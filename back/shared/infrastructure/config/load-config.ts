import { AppConfig } from './app-config.ts';
import { environmentSchema } from './environment.schema.ts';
import { InvalidConfigError } from './invalid-config.error.ts';
import { RATE_LIMIT_PER_MINUTE_BY_PROFILE } from './rate-limit-profile.constants.ts';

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
    jwt: { secret: env.JWT_SECRET, ttlSeconds: env.JWT_TTL },
    corsOrigins: env.CORS_ORIGINS,
    logLevel: env.LOG_LEVEL,
    swaggerEnabled: env.SWAGGER_ENABLED ?? env.NODE_ENV !== 'production',
    rateLimitPerMinute: RATE_LIMIT_PER_MINUTE_BY_PROFILE[env.RATE_LIMIT_PROFILE],
  });
};
