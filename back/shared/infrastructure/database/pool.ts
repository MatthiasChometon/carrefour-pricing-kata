import pg from 'pg';
import type { DatabaseTimeouts } from './database-timeouts.type.ts';
import {
  CONNECTION_TIMEOUT_MS,
  IDLE_IN_TRANSACTION_TIMEOUT_MS,
  POOL_MAX_CONNECTIONS,
} from './pool.constants.ts';

/**
 * Without timeouts for the scripts (migrations, seed: long bulk statements); the API passes its
 * statement and query timeouts so one slow query cannot exhaust the pool.
 */
export const createPool = (databaseUrl: string, timeouts?: DatabaseTimeouts): pg.Pool =>
  new pg.Pool({
    connectionString: databaseUrl,
    max: POOL_MAX_CONNECTIONS,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    ...(timeouts && {
      statement_timeout: timeouts.statementTimeoutMs,
      query_timeout: timeouts.queryTimeoutMs,
      idle_in_transaction_session_timeout: IDLE_IN_TRANSACTION_TIMEOUT_MS,
    }),
  });
