import { migrationsDirectory } from '../../../db/paths.ts';
import { runMigrations } from '../database/migration-runner.ts';
import { createPool } from '../database/pool.ts';
import { recreateDatabase } from './scratch-database.ts';
import { testDatabaseUrl } from './test-database-url.ts';

const setup = async (): Promise<void> => {
  await recreateDatabase('oneprice_test');
  const pool = createPool(testDatabaseUrl());
  try {
    await runMigrations(pool, migrationsDirectory());
  } finally {
    await pool.end();
  }
};

export default setup;
