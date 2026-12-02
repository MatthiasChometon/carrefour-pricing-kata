import { z } from 'zod';
import { parseCidr } from '../../network/parse-cidr.ts';
import { LOG_LEVELS } from '../log-level.type.ts';
import { RATE_LIMIT_PROFILES } from '../defaults/rate-limit-profile.constants.ts';
import {
  booleanFlag,
  commaSeparated,
  emptyAsUnset,
  nodeEnvironment,
  optionalText,
} from './environment-fields.ts';

const ONE_MINUTE_IN_MS = 60_000;

const origin = z.url().refine((value) => new URL(value).origin === value, {
  error: 'must be a bare origin such as https://oneprice.example.com (no path, no trailing slash)',
});

const timeoutMs = z.coerce.number().int().min(100).max(ONE_MINUTE_IN_MS).default(5_000);

const cidr = z.string().refine((value) => parseCidr(value) !== undefined, {
  error: 'must be IP ranges in CIDR notation (IPv4 /8 to /32, IPv6 /16 to /128, no zone id)',
});

/** Share of requests traced by Sentry: low by default, tracing has a cost. */
const DEFAULT_TRACES_SAMPLE_RATE = 0.1;

/**
 * The technical settings every slice relies on (database, HTTP edge, logs, Sentry). The settings
 * of one slice (JWT and Turnstile for auth, BigQuery for report) live in that slice (ADR 0024).
 */
export const environmentSchema = z
  .object({
    NODE_ENV: nodeEnvironment,
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    DATABASE_STATEMENT_TIMEOUT_MS: timeoutMs,
    DATABASE_QUERY_TIMEOUT_MS: timeoutMs,
    PORT: z.coerce.number().int().min(1).max(65_535).default(4010),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    CORS_ORIGINS: commaSeparated.default(['http://localhost:3000']).pipe(z.array(origin)),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    /** Defaults to on outside production, off in production. */
    SWAGGER_ENABLED: booleanFlag.optional(),
    /** `load-test` lifts the global rate limit for k6 runs; only allowed when NODE_ENV=test. */
    RATE_LIMIT_PROFILE: z.enum(RATE_LIMIT_PROFILES).default('standard'),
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
  });
