import type { PoolClient } from 'pg';

export const withMigrationLock = async <T>(
  client: PoolClient,
  task: () => Promise<T>,
): Promise<T> => {
  await client.query('select pg_advisory_lock($1)', [lockKey()]);
  try {
    return await task();
  } finally {
    await client.query('select pg_advisory_unlock($1)', [lockKey()]);
  }
};

const lockKey = (): number => 7_265_001;
