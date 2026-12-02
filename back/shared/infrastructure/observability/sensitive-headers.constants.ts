/**
 * Request headers never sent to Sentry: credentials (Authorization, cookies) and the visitor's
 * IP. Listed for scrubEvent and denied in the SDK's dataCollection.
 */
export const SENSITIVE_HEADERS: ReadonlySet<string> = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-forwarded-for',
  'x-real-ip',
  'cf-connecting-ip',
  'true-client-ip',
]);
