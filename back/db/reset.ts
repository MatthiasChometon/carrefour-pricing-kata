import { runMigrations } from '../shared/infrastructure/database/migrations/migration-runner.ts';
import { resetSchema } from '../shared/infrastructure/database/migrations/reset-schema.ts';
import { runSqlFiles } from '../shared/infrastructure/database/migrations/run-sql-files.ts';
import { migrationsDirectory, seedDirectory } from './paths.ts';
import { withPool } from './with-pool.ts';

await withPool(async (pool) => {
  await resetSchema(pool);
  await runMigrations(pool, migrationsDirectory());
  await runSqlFiles(pool, seedDirectory());
  console.log('Database reset, migrated and seeded.');
});
