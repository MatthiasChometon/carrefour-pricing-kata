import type { Pool, PoolClient } from 'pg';

/**
 * Runs `work` in one transaction whose writes the audit trigger attributes to `actor`: the
 * setting is transaction-local (`is_local = true`), so it never leaks to the next user of the
 * pooled connection. On failure the original error is rethrown, even if the rollback fails too,
 * and the connection is released with that error so the pool destroys it instead of reusing it.
 */
export const inAuditedTransaction = async <T>(
  pool: Pool,
  actor: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  let result: T;
  try {
    await client.query('begin');
    await client.query("select set_config('oneprice.actor', $1, true)", [actor]);
    result = await work(client);
    await client.query('commit');
  } catch (error) {
    await rollbackQuietly(client);
    client.release(error instanceof Error ? error : true);
    throw error;
  }
  client.release();
  return result;
};

/** A failed rollback means a broken connection, which the release above discards anyway. */
const rollbackQuietly = async (client: PoolClient): Promise<void> => {
  try {
    await client.query('rollback');
  } catch {
    // Deliberately ignored: the error worth reporting is the one that caused the rollback.
  }
};
