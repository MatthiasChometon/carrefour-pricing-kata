import type { Pool } from 'pg';

const POLL_INTERVAL_MS = 20;
const TIMEOUT_MS = 5_000;

/** Waits until a session of the test database is blocked on a lock by a statement starting with `sqlStart`. */
export const waitUntilBlockedOnLock = async (pool: Pool, sqlStart: string): Promise<void> => {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { rows } = await pool.query<{ blocked: boolean }>(
      `select exists (
         select from pg_stat_activity
         where datname = current_database()
           and wait_event_type = 'Lock'
           and query like $1 || '%'
       ) as blocked`,
      [sqlStart],
    );
    if (rows[0]?.blocked === true) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(`No statement starting with "${sqlStart}" got blocked on a lock.`);
};
