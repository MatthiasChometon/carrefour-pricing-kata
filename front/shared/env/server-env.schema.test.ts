import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './server-env.schema';

const SECRET = 'a-test-secret-of-at-least-32-characters';

const PRODUCTION = {
  NODE_ENV: 'production',
  API_BASE_URL: 'https://api.oneprice.example',
  JWT_SECRET: SECRET,
  CAPTCHA_ENABLED: 'true',
};

const expectEnvError = (source: Record<string, string | undefined>, name: string): void => {
  expect(() => parseServerEnv(source)).toThrow(
    expect.objectContaining({
      name: 'EnvError',
      message: expect.stringContaining(name) as string,
    }),
  );
};

describe('parseServerEnv', () => {
  it('applies local defaults when only the secret is set', () => {
    expect(parseServerEnv({ JWT_SECRET: SECRET })).toEqual({
      NODE_ENV: 'development',
      API_BASE_URL: 'http://localhost:4010',
      JWT_SECRET: SECRET,
      CAPTCHA_ENABLED: false,
      TRUSTED_PROXY_HOPS: 0,
    });
  });

  it('treats an empty variable as unset', () => {
    expect(parseServerEnv({ JWT_SECRET: SECRET, SENTRY_DSN: '', API_BASE_URL: '' })).toEqual(
      parseServerEnv({ JWT_SECRET: SECRET }),
    );
  });

  it('reads every supported variable', () => {
    const env = parseServerEnv({
      ...PRODUCTION,
      TRUSTED_PROXY_HOPS: '2',
      SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
      SENTRY_ENVIRONMENT: 'staging',
    });

    expect(env).toEqual({
      NODE_ENV: 'production',
      API_BASE_URL: 'https://api.oneprice.example',
      JWT_SECRET: SECRET,
      CAPTCHA_ENABLED: true,
      TRUSTED_PROXY_HOPS: 2,
      SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
      SENTRY_ENVIRONMENT: 'staging',
    });
  });

  it.each([
    ['JWT_SECRET', undefined],
    ['JWT_SECRET', 'too-short'],
    ['API_BASE_URL', 'not a url'],
    ['API_BASE_URL', 'ftp://api.oneprice.example'],
    ['CAPTCHA_ENABLED', 'yes'],
    ['TRUSTED_PROXY_HOPS', '-1'],
    ['TRUSTED_PROXY_HOPS', 'one'],
    ['NODE_ENV', 'staging'],
    ['SENTRY_DSN', 'nope'],
  ])('refuses an invalid %s and names it without echoing the value', (name, value) => {
    const source = { JWT_SECRET: SECRET, [name]: value };

    expectEnvError(source, name);
    if (value !== undefined) {
      expect(() => parseServerEnv(source)).not.toThrow(value);
    }
  });

  describe('in production', () => {
    it.each([
      ['API_BASE_URL', { API_BASE_URL: undefined }],
      ['CAPTCHA_ENABLED', { CAPTCHA_ENABLED: 'false' }],
      ['CAPTCHA_ENABLED', { CAPTCHA_ENABLED: undefined }],
    ])('requires %s', (name, override) => {
      expectEnvError({ ...PRODUCTION, ...override }, name);
    });

    it('leaves the runtime rules to the server start while `next build` runs', () => {
      const env = parseServerEnv({
        NODE_ENV: 'production',
        NEXT_PHASE: 'phase-production-build',
        JWT_SECRET: SECRET,
      });

      expect(env.CAPTCHA_ENABLED).toBe(false);
    });
  });
});
