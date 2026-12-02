/**
 * Every report depends on the caller's token (rights, and soon scope): private, varying on
 * Authorization, and always revalidated. Live reports get Express's weak ETag of the body, the
 * daily one an ETag derived from its refresh instant: an unchanged report answers 304 without a
 * body (a live query still runs; the saving is the transfer).
 */
export const REPORT_CACHE_CONTROL = 'private, no-cache';

export const REPORT_VARY = 'Authorization';

/** A refresh scans every applied rule: at most 2 per minute and per user (per IP without one). */
export const REFRESH_RATE_LIMIT = { name: 'report-refresh', limit: 2, ttl: 60_000 } as const;

/** An export runs one BigQuery load job per day, within a daily quota per table. */
export const EXPORT_RATE_LIMIT = { name: 'report-export', limit: 2, ttl: 60_000 } as const;
