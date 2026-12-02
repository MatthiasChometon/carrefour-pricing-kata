import { describe, expect, it } from 'vitest';
import { InvalidConfigError } from '../../../shared/infrastructure/config/loading/invalid-config.error.ts';
import { loadAuthConfig } from './load-auth-config.ts';

const validEnvironment = {
  JWT_SECRET: 'a'.repeat(32),
  TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
};

/** Not one of Cloudflare's public test secrets, which production refuses. */
const REAL_LOOKING_SECRET = '0x4AAAAAAA-real-looking-secret';

describe('loadAuthConfig', () => {
  it('applies the defaults of the optional settings', () => {
    expect(loadAuthConfig(validEnvironment).values).toEqual({
      jwt: { secret: validEnvironment.JWT_SECRET, ttlSeconds: 900 },
      captcha: {
        enabled: true,
        secretKey: validEnvironment.TURNSTILE_SECRET_KEY,
        expectedHostnames: [],
      },
    });
  });

  it('refuses a JWT secret shorter than 32 characters', () => {
    const load = (): unknown => loadAuthConfig({ ...validEnvironment, JWT_SECRET: 'a'.repeat(31) });

    expect(load).toThrow(InvalidConfigError);
    expect(load).toThrow(/JWT_SECRET: must be at least 32 characters long/);
  });

  it('refuses a token lifetime under a minute', () => {
    expect(() => loadAuthConfig({ ...validEnvironment, JWT_TTL: '30' })).toThrow(/- JWT_TTL/);
  });

  it('requires a Turnstile secret unless the captcha is explicitly turned off', () => {
    const withoutSecret = { ...validEnvironment, TURNSTILE_SECRET_KEY: '' };

    expect(() => loadAuthConfig(withoutSecret)).toThrow(
      /- TURNSTILE_SECRET_KEY: is required while TURNSTILE_ENABLED is true/,
    );
    expect(loadAuthConfig({ ...withoutSecret, TURNSTILE_ENABLED: 'false' }).values.captcha).toEqual(
      { enabled: false },
    );
  });

  it('reads the host names the Turnstile widget may be solved on', () => {
    const { values } = loadAuthConfig({
      ...validEnvironment,
      TURNSTILE_EXPECTED_HOSTNAMES: 'oneprice.example.com, www.oneprice.example.com',
    });

    expect(values.captcha).toMatchObject({
      expectedHostnames: ['oneprice.example.com', 'www.oneprice.example.com'],
    });
    expect(() =>
      loadAuthConfig({
        ...validEnvironment,
        TURNSTILE_EXPECTED_HOSTNAMES: 'https://oneprice.example.com',
      }),
    ).toThrow(/- TURNSTILE_EXPECTED_HOSTNAMES/);
  });

  describe('in production', () => {
    const production = {
      ...validEnvironment,
      NODE_ENV: 'production',
      TURNSTILE_SECRET_KEY: REAL_LOOKING_SECRET,
    };

    it('accepts a real Turnstile secret', () => {
      expect(loadAuthConfig(production).values.captcha).toMatchObject({ enabled: true });
    });

    it('refuses to turn the captcha off', () => {
      expect(() => loadAuthConfig({ ...production, TURNSTILE_ENABLED: 'false' })).toThrow(
        /- TURNSTILE_ENABLED: cannot be false in production/,
      );
    });

    it.each([
      '1x0000000000000000000000000000000AA',
      '2x0000000000000000000000000000000AA',
      '3x0000000000000000000000000000000AA',
    ])("refuses Cloudflare's public test secret %s", (secret) => {
      expect(() => loadAuthConfig({ ...production, TURNSTILE_SECRET_KEY: secret })).toThrow(
        /- TURNSTILE_SECRET_KEY: cannot be one of Cloudflare's public test secrets in production/,
      );
    });
  });
});
