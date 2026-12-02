import { z } from 'zod';
import { LOG_LEVELS } from './log-level.type.ts';
import { RATE_LIMIT_PROFILES } from './rate-limit-profile.constants.ts';

const JWT_SECRET_MIN_LENGTH = 32;
const ONE_DAY_IN_SECONDS = 86_400;
const ONE_MINUTE_IN_MS = 60_000;

const origin = z.url().refine((value) => new URL(value).origin === value, {
  error: 'must be a bare origin such as https://oneprice.example.com (no path, no trailing slash)',
});

const timeoutMs = z.coerce.number().int().min(100).max(ONE_MINUTE_IN_MS).default(5_000);

const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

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
    /** `load-test` lifts the global rate limit for k6 runs; only allowed when NODE_ENV=test. */
    RATE_LIMIT_PROFILE: z.enum(RATE_LIMIT_PROFILES).default('standard'),
  })
  .refine((env) => env.RATE_LIMIT_PROFILE === 'standard' || env.NODE_ENV === 'test', {
    path: ['RATE_LIMIT_PROFILE'],
    error: 'must be standard unless NODE_ENV=test: the rate limit is only lifted for load runs',
  });
