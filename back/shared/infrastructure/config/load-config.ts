import { AppConfig } from './app-config.ts';
import { environmentSchema } from './environment.schema.ts';
import { InvalidConfigError } from './invalid-config.error.ts';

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
    bigQueryExport:
      env.BIGQUERY_PROJECT_ID === undefined || env.BIGQUERY_DATASET === undefined
        ? null
        : {
            projectId: env.BIGQUERY_PROJECT_ID,
            datasetId: env.BIGQUERY_DATASET,
            tableId: env.BIGQUERY_TABLE,
            location: env.BIGQUERY_LOCATION,
          },
  });
};
