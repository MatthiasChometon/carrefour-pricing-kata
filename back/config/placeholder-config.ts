import { AuthConfig } from '../auth/infrastructure/config/auth-config.ts';
import { ReportConfig } from '../report/infrastructure/config/report-config.ts';
import { AppConfig } from '../shared/infrastructure/config/app-config.ts';
import type { AppConfigs } from './app-configs.type.ts';

/**
 * A configuration that boots the app without serving it, for the OpenAPI generation: no database
 * is reached (the pool connects on its first query), no secret is real, every option is off.
 */
export const placeholderConfig = (): AppConfigs => ({
  app: new AppConfig({
    database: {
      url: 'postgres://openapi:openapi@127.0.0.1:1/openapi',
      statementTimeoutMs: 5_000,
      queryTimeoutMs: 5_000,
    },
    port: 0,
    trustProxy: 0,
    trustedProxyRanges: [],
    cloudflareIpRanges: undefined,
    corsOrigins: [],
    logLevel: 'silent',
    swaggerEnabled: false,
    rateLimitPerMinute: 100,
    sentry: { enabled: false },
  }),
  auth: new AuthConfig({
    jwt: { secret: 'openapi-generation-only-not-a-real-secret', ttlSeconds: 900 },
    captcha: { enabled: false },
  }),
  report: new ReportConfig({ bigQueryExport: null }),
});
