import type { Pool } from 'pg';
import { readDatabaseUrl } from '../shared/infrastructure/database/database-url.ts';
import { createPool } from '../shared/infrastructure/database/pool.ts';
import { envFilePath } from './paths.ts';

export const withPool = async (task: (pool: Pool) => Promise<void>): Promise<void> => {
  const pool = createPool(readDatabaseUrl(envFilePath()));
  try {
    await task(pool);
  } finally {
    await pool.end();
  }
};
