import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { MigrationFile } from './migration.type.ts';

export const readMigrationFiles = async (directory: string): Promise<MigrationFile[]> => {
  const fileNames = (await readdir(directory)).filter((fileName) => fileName.endsWith('.sql'));
  return Promise.all(
    fileNames.toSorted().map((fileName) => readMigrationFile(directory, fileName)),
  );
};

const readMigrationFile = async (directory: string, fileName: string): Promise<MigrationFile> => {
  const { version, name } = parseFileName(fileName);
  const sql = (await readFile(join(directory, fileName), 'utf8')).replaceAll('\r\n', '\n');
  return { version, name, sql, checksum: sha256(sql) };
};

const parseFileName = (fileName: string): { version: string; name: string } => {
  const match = /^(\d{4})_([a-z0-9_]+)\.sql$/.exec(fileName);
  if (match?.[1] === undefined || match[2] === undefined) {
    throw new Error(`Invalid migration file name "${fileName}": expected NNNN_snake_case.sql`);
  }
  return { version: match[1], name: match[2] };
};

const sha256 = (content: string): string => createHash('sha256').update(content).digest('hex');
