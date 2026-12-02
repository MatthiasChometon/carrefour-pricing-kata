import type { Pool, PoolClient } from 'pg';
import { MigrationChecksumError } from './migration-checksum-error.ts';
import { withMigrationLock } from './migration-lock.ts';
import type { AppliedMigration, MigrationFile } from './migration.type.ts';
import { readMigrationFiles } from './read-migration-files.ts';

type AppliedRow = { version: string; checksum: string };

export const runMigrations = async (pool: Pool, directory: string): Promise<AppliedMigration[]> => {
  const files = await readMigrationFiles(directory);
  const client = await pool.connect();
  try {
    return await withMigrationLock(client, () => applyPendingMigrations(client, files));
  } finally {
    client.release();
  }
};

const applyPendingMigrations = async (
  client: PoolClient,
  files: MigrationFile[],
): Promise<AppliedMigration[]> => {
  await createMigrationTable(client);
  const applied = await readAppliedChecksums(client);
  assertNoChecksumDrift(files, applied);
  const pending = files.filter((file) => !applied.has(file.version));
  for (const file of pending) {
    await applyMigration(client, file);
  }
  return pending.map(({ version, name }) => ({ version, name }));
};

const applyMigration = async (client: PoolClient, file: MigrationFile): Promise<void> => {
  await client.query('begin');
  try {
    await client.query(file.sql);
    await client.query(
      'insert into schema_migrations (version, name, checksum) values ($1, $2, $3)',
      [file.version, file.name, file.checksum],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
};

const assertNoChecksumDrift = (files: MigrationFile[], applied: Map<string, string>): void => {
  for (const file of files) {
    const appliedChecksum = applied.get(file.version);
    if (appliedChecksum !== undefined && appliedChecksum !== file.checksum) {
      throw new MigrationChecksumError(file.version, file.name);
    }
  }
};

const readAppliedChecksums = async (client: PoolClient): Promise<Map<string, string>> => {
  const { rows } = await client.query<AppliedRow>(
    'select version, checksum from schema_migrations',
  );
  return new Map(rows.map((row) => [row.version, row.checksum]));
};

const createMigrationTable = async (client: PoolClient): Promise<void> => {
  await client.query(`
    create table if not exists schema_migrations (
      version text primary key,
      name text not null,
      checksum text not null,
      applied_at timestamptz not null default now()
    )
  `);
};
