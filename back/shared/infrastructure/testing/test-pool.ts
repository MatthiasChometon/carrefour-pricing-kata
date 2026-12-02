import type { Pool } from 'pg';
import { createPool } from '../database/pool.ts';
import { testDatabaseUrl } from './test-database-url.ts';

export const createTestPool = (): Pool => createPool(testDatabaseUrl());

/** Empties the given tables and restarts their ids; each slice names its own tables. */
export const truncateTables = async (pool: Pool, tables: readonly string[]): Promise<void> => {
  await pool.query(`truncate ${tables.join(', ')} restart identity cascade`);
};
