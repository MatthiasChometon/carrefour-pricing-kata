import { existsSync } from 'node:fs';
import { z } from 'zod';
import { parseCidr } from '../../../application/http/client-ip/ip-ranges/parse-cidr.ts';
import { LOG_LEVELS } from '../log-level.type.ts';
import { RATE_LIMIT_PROFILES } from '../defaults/rate-limit-profile.constants.ts';
import { TURNSTILE_TEST_SECRET_KEYS } from '../defaults/turnstile-test-secret-keys.constants.ts';

const JWT_SECRET_MIN_LENGTH = 32;
const ONE_DAY_IN_SECONDS = 86_400;
const ONE_MINUTE_IN_MS = 60_000;

const origin = z.url().refine((value) => new URL(value).origin === value, {
  error: 'must be a bare origin such as https://oneprice.example.com (no path, no trailing slash)',
});

const timeoutMs = z.coerce.number().int().min(100).max(ONE_MINUTE_IN_MS).default(5_000);

const cidr = z.string().refine((value) => parseCidr(value) !== undefined, {
  error: 'must be IP ranges in CIDR notation (IPv4 /8 to /32, IPv6 /16 to /128, no zone id)',
});

/** A dotenv line `NAME=` sets an empty string: it means "not set", like a missing line. */
const emptyAsUnset = (value: unknown): unknown => (value === '' ? undefined : value);

const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

/** BigQuery dataset and table names: letters, digits and underscores (no `$` partition decorator). */
const bigQueryName = z
  .string()
  .regex(/^\w{1,1024}$/, { error: 'must be letters, digits and underscores only' });
const optionalText = z.preprocess(emptyAsUnset, z.string().min(1).optional());

/** `a, b,c` → `['a', 'b', 'c']`; blank entries are dropped. */
const commaSeparated = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== ''),
);

/** Share of requests traced by Sentry: low by default, tracing has a cost. */
const DEFAULT_TRACES_SAMPLE_RATE = 0.1;

/** Lower-case DNS name, such as oneprice.example.com. */
const hostname = z
  .string()
  .regex(
    /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/,
    {
      error: 'must be lower-case host names, such as oneprice.example.com',
    },
  );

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
    /** Comma separated CIDRs of the proxies (the BFF) whose X-Forwarded-For is believed. */
    TRUSTED_PROXY_RANGES: z.preprocess(
      emptyAsUnset,
      commaSeparated.pipe(z.array(cidr)).default([]),
    ),
    /** Behind Cloudflare: trust its ranges as proxies and read the visitor from CF-Connecting-IP. */
    TRUST_CF_CONNECTING_IP: booleanFlag.default(false),
    /** Comma separated CIDRs replacing Cloudflare's published ranges (the committed list). */
    CLOUDFLARE_IP_RANGES: z.preprocess(
      emptyAsUnset,
      commaSeparated.pipe(z.array(cidr).min(1)).optional(),
    ),
    /** Cloudflare Turnstile on POST /auth/token; on unless explicitly turned off. */
    TURNSTILE_ENABLED: booleanFlag.default(true),
    TURNSTILE_SECRET_KEY: optionalText,
    /** Host names the Turnstile widget may be solved on; unset or empty skips the check. */
    TURNSTILE_EXPECTED_HOSTNAMES: z.preprocess(
      emptyAsUnset,
      commaSeparated.pipe(z.array(hostname)).default([]),
    ),
    /** Sentry error reporting runs only when a DSN is set. */
    SENTRY_DSN: z.preprocess(emptyAsUnset, z.url({ protocol: /^https?$/ }).optional()),
    /** Defaults to NODE_ENV. */
    SENTRY_ENVIRONMENT: optionalText,
    SENTRY_RELEASE: optionalText,
    SENTRY_TRACES_SAMPLE_RATE: z.preprocess(
      emptyAsUnset,
      z.coerce.number().min(0).max(1).default(DEFAULT_TRACES_SAMPLE_RATE),
    ),
  })
  .refine((env) => env.RATE_LIMIT_PROFILE === 'standard' || env.NODE_ENV === 'test', {
    path: ['RATE_LIMIT_PROFILE'],
    error: 'must be standard unless NODE_ENV=test: the rate limit is only lifted for load runs',
  })
  .refine((env) => env.TRUSTED_PROXY_RANGES.length === 0 || env.TRUST_PROXY === 0, {
    path: ['TRUSTED_PROXY_RANGES'],
    error: 'needs TRUST_PROXY=0: the ranges replace the hop count, the two do not combine',
  })
  .refine((env) => !env.TRUST_CF_CONNECTING_IP || env.TRUST_PROXY === 0, {
    path: ['TRUST_CF_CONNECTING_IP'],
    error:
      'needs TRUST_PROXY=0: behind Cloudflare the trusted proxies are its IP ranges, not a hop count',
  })
  .refine((env) => !env.TURNSTILE_ENABLED || env.TURNSTILE_SECRET_KEY !== undefined, {
    path: ['TURNSTILE_SECRET_KEY'],
    error: 'is required while TURNSTILE_ENABLED is true',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.TURNSTILE_ENABLED, {
    path: ['TURNSTILE_ENABLED'],
    error: 'cannot be false in production: the login would accept any captcha token',
  })
  .refine(
    (env) =>
      env.NODE_ENV !== 'production' ||
      env.TURNSTILE_SECRET_KEY === undefined ||
      !TURNSTILE_TEST_SECRET_KEYS.has(env.TURNSTILE_SECRET_KEY),
    {
      path: ['TURNSTILE_SECRET_KEY'],
      error: "cannot be one of Cloudflare's public test secrets in production",
    },
  )
  .refine(
    (env) => (env.BIGQUERY_PROJECT_ID === undefined) === (env.BIGQUERY_DATASET === undefined),
    {
      error: 'BIGQUERY_PROJECT_ID and BIGQUERY_DATASET go together: set both, or neither',
      path: ['BIGQUERY_DATASET'],
    },
  );
