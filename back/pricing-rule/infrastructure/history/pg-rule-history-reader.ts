import type { Pool } from 'pg';
import type { RuleHistoryPage } from '../../domain/history/rule-history-page.type.ts';
import type { RuleHistoryQuery } from '../../domain/history/rule-history-query.type.ts';
import { RuleHistoryReader } from '../../domain/history/rule-history-reader.ts';
import { RULE_HISTORY_QUERY } from './rule-history.sql.ts';
import type { RuleHistoryRow } from './rule-history-row.type.ts';
import { toRuleHistoryEntry } from './to-rule-history-entry.ts';

/** audit_log belongs to pricing-rule: only the triggers on its tables write it (ADR 0028). */
export class PgRuleHistoryReader extends RuleHistoryReader {
  constructor(private readonly pool: Pool) {
    super();
  }

  async read({ ruleId, page, pageSize }: RuleHistoryQuery): Promise<RuleHistoryPage | undefined> {
    const { rows } = await this.pool.query<RuleHistoryRow>(RULE_HISTORY_QUERY, [
      ruleId,
      pageSize,
      (page - 1) * pageSize,
    ]);
    const [row] = rows;
    const total = Number(row?.total ?? 0);
    if (row === undefined || (!row.rule_exists && total === 0)) {
      return undefined;
    }
    return { items: row.entries.map(toRuleHistoryEntry), page, pageSize, total };
  }
}
