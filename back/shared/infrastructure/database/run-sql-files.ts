import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Pool, PoolClient } from 'pg';

export const runSqlFiles = async (pool: Pool, directory: string): Promise<string[]> => {
  const fileNames = (await readdir(directory)).filter((name) => name.endsWith('.sql')).toSorted();
  const client = await pool.connect();
  try {
    for (const fileName of fileNames) {
      await runInTransaction(client, await readFile(join(directory, fileName), 'utf8'));
    }
  } finally {
    client.release();
  }
  return fileNames;
};

const runInTransaction = async (client: PoolClient, sql: string): Promise<void> => {
  await client.query('begin');
  try {
    await client.query(sql);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
};
