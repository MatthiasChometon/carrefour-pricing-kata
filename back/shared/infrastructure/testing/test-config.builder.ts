import { AppConfig } from '../config/app-config.ts';
import type { AppConfigValues } from '../config/app-config-values.type.ts';
import { testDatabaseUrl } from './test-database-url.ts';

export const TEST_JWT_SECRET = 'e2e-only-secret-that-is-long-enough-for-hs256';

export const TEST_CORS_ORIGIN = 'https://allowed.oneprice.test';

export const buildTestConfig = (overrides: Partial<AppConfigValues> = {}): AppConfig =>
  new AppConfig({
    database: { url: testDatabaseUrl(), statementTimeoutMs: 5_000, queryTimeoutMs: 5_000 },
    port: 0,
    trustProxy: 0,
    trustedProxyRanges: [],
    cloudflareIpRanges: undefined,
    jwt: { secret: TEST_JWT_SECRET, ttlSeconds: 900 },
    corsOrigins: [TEST_CORS_ORIGIN],
    logLevel: 'silent',
    swaggerEnabled: true,
    rateLimitPerMinute: 100,
    bigQueryExport: null,
    /** Off: createTestApp swaps the verifier for a fake anyway, so no test reaches Cloudflare. */
    captcha: { enabled: false },
    sentry: { enabled: false },
    ...overrides,
  });
