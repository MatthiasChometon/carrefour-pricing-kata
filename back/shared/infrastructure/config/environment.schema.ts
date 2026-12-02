import { existsSync } from 'node:fs';
import { z } from 'zod';
import { LOG_LEVELS } from './log-level.type.ts';

const JWT_SECRET_MIN_LENGTH = 32;
const ONE_DAY_IN_SECONDS = 86_400;
const ONE_MINUTE_IN_MS = 60_000;

const origin = z.url().refine((value) => new URL(value).origin === value, {
  error: 'must be a bare origin such as https://oneprice.example.com (no path, no trailing slash)',
});

const timeoutMs = z.coerce.number().int().min(100).max(ONE_MINUTE_IN_MS).default(5_000);

const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

/** BigQuery dataset and table names: letters, digits and underscores (no `$` partition decorator). */
const bigQueryName = z
  .string()
  .regex(/^\w{1,1024}$/, { error: 'must be letters, digits and underscores only' });

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    DATABASE_STATEMENT_TIMEOUT_MS: timeoutMs,
    DATABASE_QUERY_TIMEOUT_MS: timeoutMs,
    PORT: z.coerce.number().int().min(1).max(65_535).default(4010),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    JWT_SECRET: z
      .string()
      .min(JWT_SECRET_MIN_LENGTH, `must be at least ${JWT_SECRET_MIN_LENGTH} characters long`),
    JWT_TTL: z.coerce.number().int().min(60).max(ONE_DAY_IN_SECONDS).default(900),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((value) =>
        value
          .split(',')
          .map((entry) => entry.trim())
          .filter((entry) => entry !== ''),
      )
      .pipe(z.array(origin)),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    /** Defaults to on outside production, off in production. */
    SWAGGER_ENABLED: booleanFlag.optional(),
    /** The report export to BigQuery is enabled by setting both the project and the dataset. */
    BIGQUERY_PROJECT_ID: z
      .string()
      .regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/, { error: 'must be a Google Cloud project id' })
      .optional(),
    BIGQUERY_DATASET: bigQueryName.optional(),
    BIGQUERY_TABLE: bigQueryName.default('rule_daily_stats'),
    BIGQUERY_LOCATION: z.string().min(2).default('EU'),
    /** Read by the Google client itself (Application Default Credentials); checked here early. */
    GOOGLE_APPLICATION_CREDENTIALS: z
      .string()
      .refine((path) => existsSync(path), { error: 'must point to an existing key file' })
      .optional(),
  })
  .refine(
    (env) => (env.BIGQUERY_PROJECT_ID === undefined) === (env.BIGQUERY_DATASET === undefined),
    {
      error: 'BIGQUERY_PROJECT_ID and BIGQUERY_DATASET go together: set both, or neither',
      path: ['BIGQUERY_DATASET'],
    },
  );
