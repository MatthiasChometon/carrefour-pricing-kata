import { parsePublicEnv } from './public-env.schema';

/**
 * Settings shipped to the browser. Each variable is spelled out so Next.js inlines it at build
 * time; nothing else from `process.env` reaches the client bundle.
 */
export const publicEnv = parsePublicEnv({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PHASE: process.env.NEXT_PHASE,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS: process.env.NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
});
