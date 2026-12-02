import type { Pool } from 'pg';
import { ReportedRuleDirectory } from '../../domain/directory/reported-rule-directory.ts';

/**
 * Reads the tables of the pricing-rule and reference-data migrations directly: the reports are a
 * read model over the whole database, like the views of migrations 0009 to 0012.
 */
export class PgReportedRuleDirectory extends ReportedRuleDirectory {
  constructor(private readonly pool: Pool) {
    super();
  }

  async ruleExists(ruleId: number): Promise<boolean> {
    const { rowCount } = await this.pool.query('select from pricing_rule where id = $1', [ruleId]);
    return rowCount === 1;
  }

  async segmentExists(segmentCode: string): Promise<boolean> {
    const { rowCount } = await this.pool.query('select from customer_segment where code = $1', [
      segmentCode,
    ]);
    return rowCount === 1;
  }
}
