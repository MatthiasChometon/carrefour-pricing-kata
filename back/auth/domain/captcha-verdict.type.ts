/**
 * Outcome of a captcha check. `rejected`: the token is invalid, expired or already used (the
 * visitor's problem). `unavailable`: the provider could not give an answer (its outage, our
 * misconfiguration); the login is refused either way, it never fails open.
 */
export type CaptchaVerdict =
  | { readonly outcome: 'passed' }
  | { readonly outcome: 'rejected'; readonly reasons: readonly string[] }
  | { readonly outcome: 'unavailable'; readonly reason: string };
