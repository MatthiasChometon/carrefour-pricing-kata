export const TURNSTILE_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** The `action` the front gives the login widget; a token from any other widget is refused. */
export const TURNSTILE_LOGIN_ACTION = 'login';

/** Our own reasons for refusing a token Cloudflare accepted. */
export const TURNSTILE_HOSTNAME_MISMATCH = 'hostname-mismatch';
export const TURNSTILE_ACTION_MISMATCH = 'action-mismatch';

/** A real secret's success with no `action`: the widget lacks one, a deployment mistake. */
export const TURNSTILE_MISSING_ACTION =
  'siteverify success without an action: set the widget action';

/** Past this, the login answers 503 rather than hang on Cloudflare. */
export const TURNSTILE_TIMEOUT_MS = 3_000;

/**
 * Siteverify error codes caused by our side or Cloudflare's (bad or missing secret, malformed
 * request, Cloudflare's own failure): the login is refused as unavailable, not as a bad token.
 * Any other failure (invalid, expired or reused token) means the visitor must solve it again.
 */
export const TURNSTILE_SERVER_ERROR_CODES: ReadonlySet<string> = new Set([
  'missing-input-secret',
  'invalid-input-secret',
  'bad-request',
  'internal-error',
]);
