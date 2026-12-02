import { describe, expect, it } from 'vitest';
import { checkStartupEnv } from './startup-check';

const SECRET = 'a-test-secret-of-at-least-32-characters';

const PRODUCTION_SERVER = {
  NEXT_RUNTIME: 'nodejs',
  NODE_ENV: 'production',
  API_BASE_URL: 'https://api.oneprice.example',
  JWT_SECRET: SECRET,
  CAPTCHA_ENABLED: 'true',
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAreal-site-key',
};

describe('checkStartupEnv', () => {
  it('lets a valid production server start', () => {
    expect(checkStartupEnv(PRODUCTION_SERVER)).toEqual({ exit: false });
  });

  it('stops a production server without the captcha, naming the variable but no value', () => {
    const check = checkStartupEnv({ ...PRODUCTION_SERVER, CAPTCHA_ENABLED: undefined });

    expect(check.exit).toBe(true);
    expect(check.exit && check.report).toContain('CAPTCHA_ENABLED');
    expect(check.exit && check.report).not.toContain(SECRET);
  });

  it('stops on a missing secret, whatever the environment', () => {
    expect(checkStartupEnv({ NEXT_RUNTIME: 'nodejs' })).toMatchObject({ exit: true });
  });

  it('stops a production server that uses a Turnstile test key', () => {
    const check = checkStartupEnv({
      ...PRODUCTION_SERVER,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    });

    expect(check.exit && check.report).toContain('NEXT_PUBLIC_TURNSTILE_SITE_KEY');
  });

  it.each([
    [
      'during next build',
      { ...PRODUCTION_SERVER, NEXT_PHASE: 'phase-production-build', JWT_SECRET: undefined },
    ],
    ['in the Edge runtime', { ...PRODUCTION_SERVER, NEXT_RUNTIME: 'edge', JWT_SECRET: undefined }],
  ])('never stops %s', (_label, source) => {
    expect(checkStartupEnv(source)).toEqual({ exit: false });
  });
});
