export const JSON_BODY_LIMIT = '128kb';

export const CORS_ALLOWED_HEADERS = ['Authorization', 'Content-Type', 'X-Request-Id'];

export const CORS_EXPOSED_HEADERS = ['X-Request-Id', 'Retry-After', 'Location'];

export const CORS_MAX_AGE_SECONDS = 600;

/**
 * Global rate limit: per minute, per client IP and per route (the throttler key holds the
 * controller and handler names), every route included (see ADR 0011). The limit comes from the
 * configuration: 100 except in a load-test environment.
 */
export const DEFAULT_RATE_LIMIT = { name: 'default', ttl: 60_000 } as const;

/** Nest application options: the JSON parser is registered explicitly by configureApp. */
export const NEST_APPLICATION_OPTIONS = { bufferLogs: true, bodyParser: false } as const;
