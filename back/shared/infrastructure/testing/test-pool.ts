import type { Pool } from 'pg';
import { createPool } from '../database/pool.ts';
import { testDatabaseUrl } from './test-database-url.ts';

export const createTestPool = (): Pool => createPool(testDatabaseUrl());

export const clearTestData = async (pool: Pool): Promise<void> => {
  await pool.query(`
    truncate sale_line_applied_rule, sale_line, sale, pricing_rule_time_window, pricing_rule,
      product, category, audit_log
    restart identity cascade
  `);
  // The daily view would otherwise keep the figures of the previous test, and reports read it.
  await pool.query('select refresh_rule_daily_stats()');
};
