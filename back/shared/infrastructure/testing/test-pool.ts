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
};
