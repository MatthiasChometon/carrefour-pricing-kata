import type { Pool } from 'pg';
import { CATALOG_TABLES } from '../catalog/testing/public.ts';
import { PRICING_RULE_TABLES } from '../pricing-rule/testing/public.ts';
import { REPORT_TABLES, refreshReportViews } from '../report/testing/public.ts';
import { truncateTables } from '../shared/infrastructure/testing/test-pool.ts';

/** Empties the data every test writes; the users (auth) are cleared by the tests that seed them. */
export const clearTestData = async (pool: Pool): Promise<void> => {
  await truncateTables(pool, [...REPORT_TABLES, ...PRICING_RULE_TABLES, ...CATALOG_TABLES]);
  await refreshReportViews(pool);
};
