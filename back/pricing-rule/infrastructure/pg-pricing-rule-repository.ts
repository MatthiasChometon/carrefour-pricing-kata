import type { Pool, PoolClient } from 'pg';
import { inAuditedTransaction } from '../../shared/infrastructure/database/in-audited-transaction.ts';
import type { PricingRuleDefinition } from '../domain/rule/pricing-rule-definition.type.ts';
import type { PricingRulePage } from '../domain/listing/pricing-rule-page.type.ts';
import type { PricingRuleQuery } from '../domain/listing/pricing-rule-query.type.ts';
import { PricingRuleRepository } from '../domain/pricing-rule-repository.ts';
import type { PricingRule } from '../domain/rule/pricing-rule.type.ts';
import type { StatusChange } from '../domain/status/status-change.type.ts';
import type { TimeWindow } from '../domain/scope/time-window.type.ts';
import { toListFilters } from './list-filters.ts';
import { SORT_COLUMNS, SORT_DIRECTIONS } from './pricing-rule-sort-columns.constants.ts';
import { PRICING_RULE_COLUMNS } from './row-mapping/pricing-rule-columns.constants.ts';
import type { PricingRuleRow } from './row-mapping/pricing-rule-row.type.ts';
import { DEFINITION_COLUMNS, toDefinitionValues } from './row-mapping/to-definition-values.ts';
import { toPricingRule } from './row-mapping/to-pricing-rule.ts';

type Queryable = Pool | PoolClient;

const FOREIGN_KEY_VIOLATION = '23503';

/** Hand-written, parameterised SQL; every write runs in a transaction attributed to the actor. */
export class PgPricingRuleRepository extends PricingRuleRepository {
  constructor(private readonly pool: Pool) {
    super();
  }

  create(definition: PricingRuleDefinition, actor: string): Promise<PricingRule> {
    return inAuditedTransaction(this.pool, actor, async (client) => {
      const placeholders = DEFINITION_COLUMNS.map((_, index) => `$${String(index + 1)}`);
      const { rows } = await client.query<{ id: string }>(
        `insert into pricing_rule (${DEFINITION_COLUMNS.join(', ')})
         values (${placeholders.join(', ')})
         returning id`,
        toDefinitionValues(definition),
      );
      const id = Number(rows[0]?.id);
      await insertWindows(client, id, definition.windows);
      return await mustFind(client, id);
    });
  }

  async findById(id: number): Promise<PricingRule | undefined> {
    return await find(this.pool, id);
  }

  async list(query: PricingRuleQuery): Promise<PricingRulePage> {
    const { where, values } = toListFilters(query);
    const limit = `$${String(values.length + 1)}`;
    const offset = `$${String(values.length + 2)}`;
    const { rows } = await this.pool.query<PricingRuleRow & { total: string }>(
      `select ${PRICING_RULE_COLUMNS}, count(*) over () as total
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

  update(
    id: number,
    expectedVersion: number,
    definition: PricingRuleDefinition,
    actor: string,
  ): Promise<PricingRule | undefined> {
    return inAuditedTransaction(this.pool, actor, async (client) => {
      const assignments = DEFINITION_COLUMNS.map(
        (column, index) => `${column} = $${String(index + 3)}`,
      );
      const { rowCount } = await client.query(
        `update pricing_rule
         set ${assignments.join(', ')}, version = version + 1
         where id = $1 and version = $2 and status <> 'archived'`,
        [id, expectedVersion, ...toDefinitionValues(definition)],
      );
      if (rowCount === 0) {
        return undefined;
      }
      await replaceWindows(client, id, definition.windows);
      return await mustFind(client, id);
    });
  }

  changeStatus(
    { id, expectedVersion, to, from }: StatusChange,
    actor: string,
  ): Promise<PricingRule | undefined> {
    return inAuditedTransaction(this.pool, actor, async (client) => {
      const { rowCount } = await client.query(
        // activated_at and archived_at are when the rule really was in force (migration 0010):
        // now() is the transaction time, the occurred_at of the audit row of this change.
        `update pricing_rule
         set status = $2::pricing_rule_status,
             version = version + 1,
             activated_at = case when $2::pricing_rule_status = 'active' then now()
                                 else activated_at end,
             archived_at = case when $2::pricing_rule_status = 'archived' then now()
                                else archived_at end
         where id = $1 and version = $3 and status = any($4::pricing_rule_status[])`,
        [id, to, expectedVersion, from],
      );
      return rowCount === 0 ? undefined : await mustFind(client, id);
    });
  }

  async deleteUnusedDraft(id: number, actor: string): Promise<boolean> {
    try {
      return await inAuditedTransaction(this.pool, actor, async (client) => {
        const { rowCount } = await client.query(
          `delete from pricing_rule r
           where r.id = $1
             and r.status = 'draft'
             and not exists (
               select 1 from sale_line_applied_rule a where a.pricing_rule_id = r.id
             )`,
          [id],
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
    values: unknown[],
  ): Promise<string> {
    if (query.page === 1) {
      return '0';
    }
    const { rows } = await this.pool.query<{ total: string }>(
      `select count(*) as total from pricing_rule r ${where}`,
      values,
    );
    return rows[0]?.total ?? '0';
  }
}

/** One row per window, the rule id repeated; the window list is passed as parallel arrays. */
const INSERT_WINDOWS = `insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
  select $1, window_row.iso_weekday, window_row.starts_at, window_row.ends_at
  from unnest($2::smallint[], $3::time[], $4::time[])
    as window_row (iso_weekday, starts_at, ends_at)`;

/** A duplicate window fails on the primary key: nothing but the domain may hide it. */
const insertWindows = async (
  client: PoolClient,
  ruleId: number,
  windows: readonly TimeWindow[],
): Promise<void> => {
  if (windows.length === 0) {
    return;
  }
  await client.query(INSERT_WINDOWS, windowParameters(ruleId, windows));
};

/**
 * Makes the stored windows equal to `windows` by touching only those that differ: a patch that
 * keeps the windows leaves no delete-and-reinsert noise in the audit trail. Once the stale rows
 * are gone, every remaining row is one of the new windows, so the insert skips them, and only
 * them: this is the one place where a conflict on the primary key is expected.
 */
const replaceWindows = async (
  client: PoolClient,
  ruleId: number,
  windows: readonly TimeWindow[],
): Promise<void> => {
  const parameters = windowParameters(ruleId, windows);
  await client.query(
    `delete from pricing_rule_time_window stored
     where stored.pricing_rule_id = $1
       and not exists (
         select from unnest($2::smallint[], $3::time[], $4::time[])
           as window_row (iso_weekday, starts_at, ends_at)
         where (window_row.iso_weekday, window_row.starts_at, window_row.ends_at)
             = (stored.iso_weekday, stored.starts_at, stored.ends_at)
       )`,
    parameters,
  );
  if (windows.length > 0) {
    await client.query(
      `${INSERT_WINDOWS} on conflict on constraint pricing_rule_time_window_pk do nothing`,
      parameters,
    );
  }
};

const windowParameters = (
  ruleId: number,
  windows: readonly TimeWindow[],
): [number, number[], string[], string[]] => [
  ruleId,
  windows.map((window) => window.isoWeekday),
  windows.map((window) => window.startsAt),
  windows.map((window) => window.endsAt),
];

const find = async (queryable: Queryable, id: number): Promise<PricingRule | undefined> => {
  const { rows } = await queryable.query<PricingRuleRow>(
    `select ${PRICING_RULE_COLUMNS} from pricing_rule r where r.id = $1`,
    [id],
  );
  return rows[0] === undefined ? undefined : toPricingRule(rows[0]);
};

/** Reads back a row the same transaction just wrote, so it exists. */
const mustFind = async (client: PoolClient, id: number): Promise<PricingRule> => {
  const rule = await find(client, id);
  if (rule === undefined) {
    throw new Error(`Pricing rule ${String(id)} vanished inside its own transaction.`);
  }
  return rule;
};

const isForeignKeyViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === FOREIGN_KEY_VIOLATION;
