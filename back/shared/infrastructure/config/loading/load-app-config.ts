import { AppConfig } from '../app-config.ts';
import { CLOUDFLARE_IP_RANGES } from '../defaults/cloudflare-ip-ranges.constants.ts';
import { environmentSchema } from './environment.schema.ts';
import { parseEnvironment } from './parse-environment.ts';
import { RATE_LIMIT_PER_MINUTE_BY_PROFILE } from '../defaults/rate-limit-profile.constants.ts';

/** The shared section of the configuration; the composition root adds the sections of the slices. */
export const loadAppConfig = (environment: NodeJS.ProcessEnv): AppConfig => {
  const env = parseEnvironment(environmentSchema, environment);
  return new AppConfig({
    database: {
      url: env.DATABASE_URL,
      statementTimeoutMs: env.DATABASE_STATEMENT_TIMEOUT_MS,
      queryTimeoutMs: env.DATABASE_QUERY_TIMEOUT_MS,
    },
    port: env.PORT,
    trustProxy: env.TRUST_PROXY,
    trustedProxyRanges: env.TRUSTED_PROXY_RANGES,
    cloudflareIpRanges: env.TRUST_CF_CONNECTING_IP
      ? (env.CLOUDFLARE_IP_RANGES ?? CLOUDFLARE_IP_RANGES)
      : undefined,
    corsOrigins: env.CORS_ORIGINS,
    logLevel: env.LOG_LEVEL,
    swaggerEnabled: env.SWAGGER_ENABLED ?? env.NODE_ENV !== 'production',
    rateLimitPerMinute: RATE_LIMIT_PER_MINUTE_BY_PROFILE[env.RATE_LIMIT_PROFILE],
    sentry:
      env.SENTRY_DSN === undefined
        ? { enabled: false }
        : {
            enabled: true,
            dsn: env.SENTRY_DSN,
            environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
            release: env.SENTRY_RELEASE,
            tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
          },
  });
};
