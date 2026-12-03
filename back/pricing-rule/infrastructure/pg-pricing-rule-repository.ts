import type { Pool } from 'pg';
import { inAuditedTransaction } from '../../shared/infrastructure/database/in-audited-transaction.ts';
import type { PricingRulePage } from '../domain/listing/pricing-rule-page.type.ts';
import type { PricingRuleQuery } from '../domain/listing/pricing-rule-query.type.ts';
import { PricingRuleRepository } from '../domain/pricing-rule-repository.ts';
import type { PricingRule } from '../domain/rule/pricing-rule.ts';
import { wholeNumber } from '../../shared/infrastructure/database/rows/parse-column.ts';
import { requiredColumn } from '../../shared/infrastructure/database/rows/required-column.ts';
import { toListFilters } from './listing/list-filters.ts';
import { SORT_COLUMNS, SORT_DIRECTIONS } from './listing/pricing-rule-sort-columns.constants.ts';
import { findPricingRule, mustFindPricingRule } from './rows/find-pricing-rule.ts';
import { PRICING_RULE_SELECT } from './rows/pricing-rule-columns.ts';
import type { PricingRuleRow } from './rows/pricing-rule-row.type.ts';
import { toPricingRule } from './rows/to-pricing-rule.ts';
import { isForeignKeyViolation } from './writes/is-foreign-key-violation.ts';
import { insertWindows, replaceWindows } from './writes/write-windows.ts';
import {
  WRITTEN_COLUMN_NAMES,
  writtenPlaceholders,
  writtenValues,
} from './writes/written-values.ts';

/**
 * Hand-written, parameterised SQL; every write runs in a transaction attributed to the actor.
 * The aggregate decides every change; the WHERE clauses of the writes repeat the guards that a
 * concurrent request could break after the read (ADR 0022), as the last line of defence.
 */
export class PgPricingRuleRepository extends PricingRuleRepository {
  constructor(private readonly pool: Pool) {
    super();
  }

  async nextId(): Promise<number> {
    const { rows } = await this.pool.query<{ id: string }>(
      `select nextval(pg_get_serial_sequence('pricing_rule', 'id')) as id`,
    );
    return wholeNumber(requiredColumn(rows[0]?.id ?? null, 'id'), 'id');
  }

  async findById(id: number): Promise<PricingRule | undefined> {
    return await findPricingRule(this.pool, id);
  }

  async list(query: PricingRuleQuery): Promise<PricingRulePage> {
    const { where, values } = toListFilters(query);
    const limit = `$${String(values.length + 1)}`;
    const offset = `$${String(values.length + 2)}`;
    const { rows } = await this.pool.query<PricingRuleRow & { total: string }>(
      `select ${PRICING_RULE_SELECT}, count(*) over () as total
       from pricing_rule r
       ${where}
       order by ${SORT_COLUMNS[query.sort]} ${SORT_DIRECTIONS[query.order]}, r.id
       limit ${limit} offset ${offset}`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    const total =
      rows[0] === undefined ? await this.countBeyondLastPage(query, where, values) : rows[0].total;
    return {
      items: rows.map(toPricingRule),
      page: query.page,
      pageSize: query.pageSize,
      total: Number(total),
    };
  }

  /** The id comes from the identity sequence (`nextId`), hence `overriding system value`. */
  add(rule: PricingRule, actor: string): Promise<PricingRule> {
    const snapshot = rule.toSnapshot();
    return inAuditedTransaction(this.pool, actor, async (client) => {
      await client.query(
        `insert into pricing_rule (id, ${WRITTEN_COLUMN_NAMES.join(', ')})
         overriding system value
         values ($1, ${writtenPlaceholders(2).join(', ')})`,
        [snapshot.id, ...writtenValues(snapshot)],
      );
      await insertWindows(client, snapshot.id, snapshot.windows);
      return await mustFindPricingRule(client, snapshot.id);
    });
  }

  /**
   * Guards: still at the version the rule was read at, and never rewrites an archived rule. A
   * status change is stamped with `now()`, the transaction time, which is also the `occurred_at`
   * of its audit row and the new `updated_at` (migration 0010). On the right of `set`, `status`
   * is the stored value, before this write.
   */
  save(rule: PricingRule, actor: string): Promise<PricingRule | undefined> {
    const snapshot = rule.toSnapshot();
    const placeholders = writtenPlaceholders(3);
    const assignments = WRITTEN_COLUMN_NAMES.map(
      (column, index) => `${column} = ${placeholders[index] ?? ''}`,
    );
    const newStatus = `${placeholders[WRITTEN_COLUMN_NAMES.indexOf('status')] ?? ''}::pricing_rule_status`;
    return inAuditedTransaction(this.pool, actor, async (client) => {
      const { rowCount } = await client.query(
        `update pricing_rule
         set ${assignments.join(', ')}, version = version + 1,
           activated_at = case when status <> 'active' and ${newStatus} = 'active'
             then now() else activated_at end,
           archived_at = case when status <> 'archived' and ${newStatus} = 'archived'
             then now() else archived_at end
         where id = $1 and version = $2 and status <> 'archived'`,
        [snapshot.id, snapshot.version, ...writtenValues(snapshot)],
      );
      if (rowCount === 0) {
        return undefined;
      }
      await replaceWindows(client, snapshot.id, snapshot.windows);
      return await mustFindPricingRule(client, snapshot.id);
    });
  }

  /**
   * Guards: still at the version the rule was read at, still a draft, no sale line uses it (read
   * through report_rule_usage, the view report publishes, never its tables).
   */
  async delete(rule: PricingRule, actor: string): Promise<boolean> {
    try {
      return await inAuditedTransaction(this.pool, actor, async (client) => {
        const { rowCount } = await client.query(
          `delete from pricing_rule r
           where r.id = $1
             and r.version = $2
             and r.status = 'draft'
             and not exists (
               select 1 from report_rule_usage u where u.pricing_rule_id = r.id
             )`,
          [rule.id, rule.version],
        );
        return rowCount === 1;
      });
    } catch (error) {
      // A rule applied to a sale line after the NOT EXISTS check: the rule is used, so it stays.
      if (isForeignKeyViolation(error)) {
        return false;
      }
      throw error;
    }
  }

  /** A page past the end has no row to carry the window count: count on its own. */
  private async countBeyondLastPage(
    query: PricingRuleQuery,
    where: string,
    values: readonly unknown[],
  ): Promise<string> {
    if (query.page === 1) {
      return '0';
    }
    const { rows } = await this.pool.query<{ total: string }>(
      `select count(*) as total from pricing_rule r ${where}`,
      [...values],
    );
    return rows[0]?.total ?? '0';
  }
}
