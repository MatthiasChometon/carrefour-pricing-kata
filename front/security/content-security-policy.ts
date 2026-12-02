/** Origin serving the Turnstile script and its challenge iframe. */
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

export type CspInput = {
  /** Fresh per request; only scripts carrying it (or loaded by them) run. */
  nonce: string;
  /** React's dev tooling evaluates code: allowed in development only. */
  isDev: boolean;
  /** Where the browser SDK sends events, when Sentry is configured. */
  sentryIngestOrigin?: string;
};

/**
 * Strict Content-Security-Policy: nonce + 'strict-dynamic' for scripts, Turnstile as the only
 * third party, Sentry's ingest host only when configured. Styles keep 'unsafe-inline' because
 * Next.js, Radix and Turnstile set inline style attributes, which nonces cannot cover.
 */
export const buildCsp = ({ nonce, isDev, sentryIngestOrigin }: CspInput): string => {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      TURNSTILE_ORIGIN,
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(sentryIngestOrigin === undefined ? [] : [sentryIngestOrigin])],
    'frame-src': [TURNSTILE_ORIGIN],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  const policy = Object.entries(directives).map(
    ([name, sources]) => `${name} ${sources.join(' ')}`,
  );
  return [...policy, ...(isDev ? [] : ['upgrade-insecure-requests'])].join('; ');
};
