/**
 * Live reports are computed per request and depend on the caller's rights: private, and always
 * revalidated. Express adds a weak ETag of the body, so an unchanged report answers 304 without
 * a body (the query still runs; the saving is the transfer).
 */
export const LIVE_REPORT_CACHE_CONTROL = 'private, no-cache';

/**
 * The daily report changes only on refresh: a client may reuse it for a minute, then revalidates
 * with the ETag derived from the refresh instant.
 */
export const DAILY_REPORT_CACHE_CONTROL = 'private, max-age=60';

/** A refresh scans every applied rule: at most 2 per minute and per client IP. */
export const REFRESH_RATE_LIMIT = { default: { limit: 2, ttl: 60_000 } };
