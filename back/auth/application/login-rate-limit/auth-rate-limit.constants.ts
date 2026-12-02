import type { ThrottlerOptions } from '@nestjs/throttler';
import { trackLoginAttempt } from './login-attempt-tracker.ts';
import { skipUnlessLoginRoute } from './skip-unless-login-route.ts';

const ONE_MINUTE_IN_MS = 60_000;

/**
 * Brute-force brakes on POST /auth/token, added to the global per-IP throttler (see ADR 0011):
 * - `login-ip`: 20 attempts per minute per client IP, whatever the e-mails (password spraying);
 * - `login-account`: 5 attempts per minute per client IP and normalised e-mail (guessing).
 * Both are skipped on every route not marked @LoginRateLimited().
 */
export const LOGIN_THROTTLERS: readonly ThrottlerOptions[] = [
  { name: 'login-ip', limit: 20, ttl: ONE_MINUTE_IN_MS, skipIf: skipUnlessLoginRoute },
  {
    name: 'login-account',
    limit: 5,
    ttl: ONE_MINUTE_IN_MS,
    skipIf: skipUnlessLoginRoute,
    getTracker: trackLoginAttempt,
  },
];
