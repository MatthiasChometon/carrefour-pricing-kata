export const POOL_MAX_CONNECTIONS = 10;

/** Fail fast when PostgreSQL is unreachable instead of hanging a request (or a readiness probe). */
export const CONNECTION_TIMEOUT_MS = 2_000;

/** A transaction left open by a crashed request must not hold its locks for long. */
export const IDLE_IN_TRANSACTION_TIMEOUT_MS = 10_000;
