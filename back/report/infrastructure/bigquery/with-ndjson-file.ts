import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Writes the rows as newline-delimited JSON to a private temporary file, hands its path to the
 * task (the client loads a local file through a resumable upload) and removes it afterwards.
 */
export const withNdjsonFile = async <T>(
  rows: readonly object[],
  task: (path: string) => Promise<T>,
): Promise<T> => {
  const directory = await mkdtemp(join(tmpdir(), 'oneprice-export-'));
  const path = join(directory, 'rows.ndjson');
  try {
    await writeFile(path, rows.map((row) => JSON.stringify(row)).join('\n'), 'utf8');
    return await task(path);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};
