import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './server-env.schema';

describe('parseServerEnv', () => {
  it('applies local defaults when nothing is set', () => {
    expect(parseServerEnv({})).toEqual({
      NODE_ENV: 'development',
      API_BASE_URL: 'http://localhost:4010',
      CAPTCHA_ENABLED: false,
    });
  });

  it('treats an empty variable as unset', () => {
    expect(parseServerEnv({ SENTRY_DSN: '', API_BASE_URL: '' })).toEqual(parseServerEnv({}));
  });

  it('reads every supported variable', () => {
    const env = parseServerEnv({
      NODE_ENV: 'production',
      API_BASE_URL: 'https://api.oneprice.example',
      CAPTCHA_ENABLED: 'true',
      SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
      SENTRY_ENVIRONMENT: 'staging',
    });

    expect(env).toEqual({
      NODE_ENV: 'production',
      API_BASE_URL: 'https://api.oneprice.example',
      CAPTCHA_ENABLED: true,
      SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2',
      SENTRY_ENVIRONMENT: 'staging',
    });
  });

  it.each([
    ['API_BASE_URL', 'not a url'],
    ['API_BASE_URL', 'ftp://api.oneprice.example'],
    ['CAPTCHA_ENABLED', 'yes'],
    ['NODE_ENV', 'staging'],
    ['SENTRY_DSN', 'nope'],
  ])('refuses an invalid %s and names it without echoing the value', (name, value) => {
    expect(() => parseServerEnv({ [name]: value })).toThrow(
      expect.objectContaining({
        name: 'EnvError',
        message: expect.stringContaining(name) as string,
      }),
    );
    expect(() => parseServerEnv({ [name]: value })).not.toThrow(value);
  });
});
