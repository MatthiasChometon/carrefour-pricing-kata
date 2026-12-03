import type { Pool } from 'pg';
import { ReportedRuleDirectory } from '../../domain/directory/reported-rule-directory.ts';

/**
 * Reads the views pricing-rule and catalog publish (ADR 0023, ADR 0026), never their tables: a draft
 * rule exists too, so a report on it answers zeros rather than "unknown rule".
 */
export class PgReportedRuleDirectory extends ReportedRuleDirectory {
  constructor(private readonly pool: Pool) {
    super();
  }

  async ruleExists(ruleId: number): Promise<boolean> {
    const { rowCount } = await this.pool.query('select from pricing_rule_reported where id = $1', [
      ruleId,
    ]);
    return rowCount === 1;
  }

  async segmentExists(segmentCode: string): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      'select from catalog_customer_segment where code = $1',
      [segmentCode],
    );
    return rowCount === 1;
  }
}
