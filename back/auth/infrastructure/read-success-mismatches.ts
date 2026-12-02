import {
  TURNSTILE_ACTION_MISMATCH,
  TURNSTILE_HOSTNAME_MISMATCH,
  TURNSTILE_LOGIN_ACTION,
} from './turnstile.constants.ts';
import type { SolvedChallenge } from './solved-challenge.type.ts';

/**
 * Why a token Cloudflare accepted is still not ours: solved on a host that is not allowed (when an
 * allow-list is configured), or by a widget other than the login one (`action` = `login`).
 */
export const readSuccessMismatches = (
  { hostname, action, fromTestingKey }: SolvedChallenge,
  expectedHostnames: readonly string[],
): string[] => {
  const mismatches: string[] = [];
  if (
    expectedHostnames.length > 0 &&
    (hostname === undefined || !expectedHostnames.includes(hostname))
  ) {
    mismatches.push(TURNSTILE_HOSTNAME_MISMATCH);
  }
  if (!fromTestingKey && action !== TURNSTILE_LOGIN_ACTION) {
    mismatches.push(TURNSTILE_ACTION_MISMATCH);
  }
  return mismatches;
};
