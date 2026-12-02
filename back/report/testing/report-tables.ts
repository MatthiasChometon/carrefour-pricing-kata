import type { Pool } from 'pg';

/** The receipts the reports read, emptied between tests. */
export const REPORT_TABLES: readonly string[] = ['sale_line_applied_rule', 'sale_line', 'sale'];

/** The daily view would otherwise keep the figures of the previous test, and reports read it. */
export const refreshReportViews = async (pool: Pool): Promise<void> => {
  await pool.query('select refresh_rule_daily_stats()');
};
