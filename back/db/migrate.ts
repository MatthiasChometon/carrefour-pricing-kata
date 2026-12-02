import { runMigrations } from '../shared/infrastructure/database/migrations/migration-runner.ts';
import { migrationsDirectory } from './paths.ts';
import { withPool } from './with-pool.ts';

await withPool(async (pool) => {
  const applied = await runMigrations(pool, migrationsDirectory());
  console.log(
    applied.length === 0
      ? 'Database is up to date.'
      : `Applied: ${applied.map(({ version, name }) => `${version}_${name}`).join(', ')}`,
  );
});
