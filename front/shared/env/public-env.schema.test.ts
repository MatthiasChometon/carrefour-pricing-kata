import { describe, expect, it } from 'vitest';
import {
  parsePublicEnv,
  TURNSTILE_ALWAYS_PASSES_SITE_KEY,
  TURNSTILE_DUMMY_SITE_KEYS,
} from './public-env.schema';

describe('parsePublicEnv', () => {
  it("defaults to Cloudflare's always-passing Turnstile test key", () => {
    expect(parsePublicEnv({})).toEqual({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: TURNSTILE_ALWAYS_PASSES_SITE_KEY,
    });
  });

  it('keeps a configured site key and Sentry DSN', () => {
    expect(
      parsePublicEnv({
        NODE_ENV: 'production',
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAreal',
        NEXT_PUBLIC_SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
      }),
    ).toEqual({
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAreal',
      NEXT_PUBLIC_SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
    });
  });

  it('refuses a Sentry DSN that is not a URL', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SENTRY_DSN: 'nope' })).toThrow(
      /NEXT_PUBLIC_SENTRY_DSN/,
    );
  });

  it.each([undefined, ...TURNSTILE_DUMMY_SITE_KEYS])(
    'refuses the Turnstile test key %s in production',
    (siteKey) => {
      expect(() =>
        parsePublicEnv({ NODE_ENV: 'production', NEXT_PUBLIC_TURNSTILE_SITE_KEY: siteKey }),
      ).toThrow(/NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
    },
  );

  it('accepts a test key while `next build` runs', () => {
    expect(
      parsePublicEnv({ NODE_ENV: 'production', NEXT_PHASE: 'phase-production-build' }),
    ).toEqual({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: TURNSTILE_ALWAYS_PASSES_SITE_KEY });
  });
});
