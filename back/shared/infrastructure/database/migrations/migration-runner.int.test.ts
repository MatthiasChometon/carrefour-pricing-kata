import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { migrationsDirectory } from '../../../../db/paths.ts';
import { createScratchDatabase, type ScratchDatabase } from '../../testing/scratch-database.ts';
import { migrationRunnerDatabaseName } from '../../testing/test-database-url.ts';
import { MigrationChecksumError } from './migration-checksum-error.ts';
import { runMigrations } from './migration-runner.ts';

describe('migration runner', () => {
  let database: ScratchDatabase;
  let directory: string;

  beforeAll(async () => {
    database = await createScratchDatabase(migrationRunnerDatabaseName());
  });

  beforeEach(async () => {
    await database.pool.query('drop schema public cascade');
    await database.pool.query('create schema public');
    directory = await mkdtemp(join(tmpdir(), 'oneprice-migrations-'));
    await cp(migrationsDirectory(), directory, { recursive: true });
  });

  afterEach(async () => {
    await rm(directory, { recursive: true });
  });

  afterAll(async () => {
    await database.drop();
  });

  it('applies every migration in order on an empty database', async () => {
    const applied = await runMigrations(database.pool, directory);

    const { rows } = await database.pool.query<{ version: string }>(
      'select version from schema_migrations order by version',
    );
    expect(rows.map((row) => row.version)).toEqual(applied.map((migration) => migration.version));
    expect(applied[0]?.version).toBe('0001');
  });

  it('does nothing when every migration is already applied', async () => {
    await runMigrations(database.pool, directory);

    const secondRun = await runMigrations(database.pool, directory);

    expect(secondRun).toEqual([]);
  });

  it('rejects an applied migration whose content changed', async () => {
    await runMigrations(database.pool, directory);
    const file = join(directory, '0001_reference_data.sql');
    await writeFile(file, `${await readFile(file, 'utf8')}\n-- edited later\n`);

    await expect(runMigrations(database.pool, directory)).rejects.toBeInstanceOf(
      MigrationChecksumError,
    );
  });

  it('rolls back a failing migration and leaves it pending', async () => {
    await writeFile(join(directory, '9999_broken.sql'), 'create table ok (id int); select 1/0;');

    await expect(runMigrations(database.pool, directory)).rejects.toThrow('division by zero');

    const { rows } = await database.pool.query<{ version: string }>(
      'select version from schema_migrations where version = $1',
      ['9999'],
    );
    const table = await database.pool.query<{ found: string | null }>(
      "select to_regclass('public.ok') as found",
    );
    expect(rows).toEqual([]);
    expect(table.rows[0]?.found).toBeNull();
  });
});
