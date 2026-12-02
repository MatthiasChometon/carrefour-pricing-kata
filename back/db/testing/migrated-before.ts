import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runMigrations } from '../../shared/infrastructure/database/migrations/migration-runner.ts';
import type { AppliedMigration } from '../../shared/infrastructure/database/migrations/migration.type.ts';
import {
  createScratchDatabase,
  type ScratchDatabase,
} from '../../shared/infrastructure/testing/scratch-database.ts';
import { migrationsDirectory } from '../paths.ts';

/** A scratch database migrated up to the migration under test, which it then runs on demand. */
export type MigratedBefore = {
  database: ScratchDatabase;
  runMigrationUnderTest: () => Promise<AppliedMigration[]>;
  drop: () => Promise<void>;
};

export const migrateBefore = async (name: string, migration: string): Promise<MigratedBefore> => {
  const database = await createScratchDatabase(name);
  const directory = await mkdtemp(join(tmpdir(), 'oneprice-migration-'));
  await cp(migrationsDirectory(), directory, {
    recursive: true,
    filter: (source) => !source.endsWith('.sql') || source < join(migrationsDirectory(), migration),
  });
  await runMigrations(database.pool, directory);
  return {
    database,
    runMigrationUnderTest: async () => {
      await cp(join(migrationsDirectory(), migration), join(directory, migration));
      return runMigrations(database.pool, directory);
    },
    drop: async () => {
      await rm(directory, { recursive: true });
      await database.drop();
    },
  };
};
