import { describe, expect, it } from 'vitest';
import { readMigrationFiles } from '../../shared/infrastructure/database/migrations/read-migration-files.ts';
import { migrationsDirectory } from '../paths.ts';
import { RELEASED_MIGRATION_CHECKSUMS } from '../testing/released-migration-checksums.constants.ts';

const migrationChecksums = async (): Promise<Record<string, string>> => {
  const files = await readMigrationFiles(migrationsDirectory());
  return Object.fromEntries(files.map((file) => [`${file.version}_${file.name}`, file.checksum]));
};

describe('released migrations', () => {
  it('are never edited, not even their comments, so databases that applied them still migrate', async () => {
    const checksums = await migrationChecksums();

    const released = Object.fromEntries(
      Object.keys(RELEASED_MIGRATION_CHECKSUMS).map((migration) => [
        migration,
        checksums[migration],
      ]),
    );

    expect(released).toEqual(RELEASED_MIGRATION_CHECKSUMS);
  });

  it('list every migration file, so a new one is frozen once it ships', async () => {
    const checksums = await migrationChecksums();

    expect(Object.keys(checksums)).toEqual(Object.keys(RELEASED_MIGRATION_CHECKSUMS));
  });
});
