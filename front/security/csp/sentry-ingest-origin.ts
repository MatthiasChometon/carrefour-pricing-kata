/** The origin a Sentry DSN posts events to (`https://o1.ingest.sentry.io`), or none without a DSN. */
export const sentryIngestOrigin = (dsn: string | undefined): string | undefined =>
  dsn === undefined ? undefined : new URL(dsn).origin;
