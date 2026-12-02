import { describe, expect, it } from 'vitest';
import { sentryIngestOrigin } from './sentry-ingest-origin';

describe('sentryIngestOrigin', () => {
  it('keeps only the origin of the DSN, never its key', () => {
    expect(sentryIngestOrigin('https://publickey@o1.ingest.de.sentry.io/42')).toBe(
      'https://o1.ingest.de.sentry.io',
    );
  });

  it('gives nothing without a DSN', () => {
    expect(sentryIngestOrigin(undefined)).toBeUndefined();
  });
});
