import type { Pool, PoolClient } from 'pg';

/**
 * Runs `work` in one transaction whose writes the audit trigger attributes to `actor`: the
 * setting is transaction-local (`is_local = true`), so it never leaks to the next user of the
 * pooled connection.
 */
export const inAuditedTransaction = async <T>(
  pool: Pool,
  actor: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query("select set_config('oneprice.actor', $1, true)", [actor]);
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
};
