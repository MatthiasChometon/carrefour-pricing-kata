import { runMigrations } from '../shared/infrastructure/database/migration-runner.ts';
import { resetSchema } from '../shared/infrastructure/database/reset-schema.ts';
import { runSqlFiles } from '../shared/infrastructure/database/run-sql-files.ts';
import { migrationsDirectory, seedDirectory } from './paths.ts';
import { withPool } from './with-pool.ts';

await withPool(async (pool) => {
  await resetSchema(pool);
  await runMigrations(pool, migrationsDirectory());
  await runSqlFiles(pool, seedDirectory());
  console.log('Database reset, migrated and seeded.');
});
