/**
 * Cloudflare's public dummy Turnstile secrets (always passes, always fails, token already spent),
 * documented on https://developers.cloudflare.com/turnstile/troubleshooting/testing/. Fine for
 * development and tests; refused in production, where they would disable the bot check.
 */
export const TURNSTILE_TEST_SECRET_KEYS: ReadonlySet<string> = new Set([
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
]);
