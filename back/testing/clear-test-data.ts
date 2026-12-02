import type { Pool } from 'pg';
import { CATALOG_TABLES } from '../catalog/testing/public.ts';
import { REPORT_TABLES, refreshReportViews } from '../report/testing/public.ts';
import { truncateTables } from '../shared/infrastructure/testing/test-pool.ts';

/**
 * The pricing-rule tables, named here until that slice declares them in its testing/public.ts
 * like catalog and report do (its object model is being reworked separately).
 */
const PRICING_RULE_TABLES: readonly string[] = [
  'pricing_rule_time_window',
  'pricing_rule',
  'audit_log',
];

/** Empties the data every test writes; the users (auth) are cleared by the tests that seed them. */
export const clearTestData = async (pool: Pool): Promise<void> => {
  await truncateTables(pool, [...REPORT_TABLES, ...PRICING_RULE_TABLES, ...CATALOG_TABLES]);
  await refreshReportViews(pool);
};
