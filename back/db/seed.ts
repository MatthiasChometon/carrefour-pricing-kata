import { runSqlFiles } from '../shared/infrastructure/database/migrations/run-sql-files.ts';
import { seedDirectory } from './paths.ts';
import { withPool } from './with-pool.ts';

await withPool(async (pool) => {
  const started = performance.now();
  const files = await runSqlFiles(pool, seedDirectory());
  const duration = Math.round(performance.now() - started);
  console.log(`Seeded with ${files.length} files in ${duration} ms.`);
});
