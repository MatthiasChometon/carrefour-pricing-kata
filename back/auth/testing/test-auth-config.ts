import { AuthConfig } from '../infrastructure/config/auth-config.ts';

const TEST_JWT_SECRET = 'e2e-only-secret-that-is-long-enough-for-hs256';

/** Captcha off: createTestApp swaps the verifier for a fake anyway, so no test reaches Cloudflare. */
export const testAuthConfig = (): AuthConfig =>
  new AuthConfig({
    jwt: { secret: TEST_JWT_SECRET, ttlSeconds: 900 },
    captcha: { enabled: false },
  });
