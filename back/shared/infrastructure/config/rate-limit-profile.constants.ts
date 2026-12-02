/**
 * Global requests per minute, per client IP and per route (ADR 0011), by profile:
 * - `standard`: the production limit, 100;
 * - `load-test`: high enough that k6, sending everything from one IP, measures the API and not the
 *   throttler. Only accepted when NODE_ENV is test (see docs/performance.md). The login and
 *   report-refresh limits stay as they are in every profile.
 */
export const RATE_LIMIT_PER_MINUTE_BY_PROFILE = {
  standard: 100,
  'load-test': 1_000_000,
} as const;

export type RateLimitProfile = keyof typeof RATE_LIMIT_PER_MINUTE_BY_PROFILE;

export const RATE_LIMIT_PROFILES = Object.keys(RATE_LIMIT_PER_MINUTE_BY_PROFILE) as [
  RateLimitProfile,
  ...RateLimitProfile[],
];
