import type { Session } from '../lifecycle.ts';
import { trySignIn } from './sign-in.ts';

const MINUTE_MS = 60_000;

/** Renew well before the 15-minute default token lifetime (JWT_TTL=900) runs out. */
const RENEW_AFTER_MS = 10 * MINUTE_MS;

/**
 * Each virtual user renews at a random moment within this window, so that renewals stay under the
 * login throttlers (5 per minute per account, ADR 0011) instead of arriving all at once.
 */
const RENEW_SPREAD_MS = 3 * MINUTE_MS;

/** After a throttled renewal, wait this long before the next attempt. */
const RETRY_AFTER_MS = 30_000;

type HeldToken = { readonly token: string; readonly renewAt: number };

const renewalTime = (signedInAt: number): number =>
  signedInAt + RENEW_AFTER_MS + Math.random() * RENEW_SPREAD_MS;

/** Module state is per virtual user in k6: each one holds and renews its own copy. */
let held: HeldToken | undefined;

/**
 * The token for the current iteration: the one signed in by setup(), renewed by this virtual user
 * once it is about 10 minutes old, so the short runs never sign in again. With many virtual users
 * the per-account sign-in limit spreads renewals over several minutes: long runs rely on the load
 * overlay's JWT_TTL of one hour, not on renewal alone.
 */
export const sessionToken = (session: Session): string => {
  held ??= { token: session.token, renewAt: renewalTime(session.signedInAt) };
  const now = Date.now();
  if (now < held.renewAt) {
    return held.token;
  }
  const renewed = trySignIn();
  held =
    renewed === undefined
      ? { token: held.token, renewAt: now + RETRY_AFTER_MS }
      : { token: renewed, renewAt: renewalTime(now) };
  return held.token;
};
