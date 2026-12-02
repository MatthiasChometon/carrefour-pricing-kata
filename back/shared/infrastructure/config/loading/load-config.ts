import { AppConfig } from '../app-config.ts';
import { CLOUDFLARE_IP_RANGES } from '../defaults/cloudflare-ip-ranges.constants.ts';
import { environmentSchema } from './environment.schema.ts';
import { InvalidConfigError } from './invalid-config.error.ts';
import { RATE_LIMIT_PER_MINUTE_BY_PROFILE } from '../defaults/rate-limit-profile.constants.ts';

export const loadConfig = (environment: NodeJS.ProcessEnv): AppConfig => {
  const parsed = environmentSchema.safeParse(environment);
  if (!parsed.success) {
    throw new InvalidConfigError(
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  const env = parsed.data;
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
    jwt: { secret: env.JWT_SECRET, ttlSeconds: env.JWT_TTL },
    corsOrigins: env.CORS_ORIGINS,
    logLevel: env.LOG_LEVEL,
    swaggerEnabled: env.SWAGGER_ENABLED ?? env.NODE_ENV !== 'production',
    rateLimitPerMinute: RATE_LIMIT_PER_MINUTE_BY_PROFILE[env.RATE_LIMIT_PROFILE],
    bigQueryExport:
      env.BIGQUERY_PROJECT_ID === undefined || env.BIGQUERY_DATASET === undefined
        ? null
        : {
            projectId: env.BIGQUERY_PROJECT_ID,
            datasetId: env.BIGQUERY_DATASET,
            tableId: env.BIGQUERY_TABLE,
            location: env.BIGQUERY_LOCATION,
          },
    captcha:
      env.TURNSTILE_ENABLED && env.TURNSTILE_SECRET_KEY !== undefined
        ? {
            enabled: true,
            secretKey: env.TURNSTILE_SECRET_KEY,
            expectedHostnames: env.TURNSTILE_EXPECTED_HOSTNAMES,
          }
        : { enabled: false },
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
