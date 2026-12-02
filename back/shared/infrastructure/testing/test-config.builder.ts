import { AppConfig } from '../config/app-config.ts';
import type { AppConfigValues } from '../config/app-config-values.type.ts';
import { testDatabaseUrl } from './test-database-url.ts';

export const TEST_CORS_ORIGIN = 'https://allowed.oneprice.test';

export const buildTestConfig = (overrides: Partial<AppConfigValues> = {}): AppConfig =>
  new AppConfig({
    database: { url: testDatabaseUrl(), statementTimeoutMs: 5_000, queryTimeoutMs: 5_000 },
    port: 0,
    trustProxy: 0,
    trustedProxyRanges: [],
    cloudflareIpRanges: undefined,
    corsOrigins: [TEST_CORS_ORIGIN],
    logLevel: 'silent',
    swaggerEnabled: true,
    rateLimitPerMinute: 100,
    sentry: { enabled: false },
    ...overrides,
  });
