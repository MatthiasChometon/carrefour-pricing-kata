import { sweepK6Rules } from '../flows/sweep-k6-rules.ts';
import { signIn, trySignIn } from './session/sign-in.ts';

/** What setup() hands to every virtual user: the token and when it was issued (epoch ms). */
export type Session = { readonly token: string; readonly signedInAt: number };

/** Signs in once for the whole run (see sign-in.ts); session-token.ts renews it on long runs. */
export const setup = (): Session => ({ token: signIn(), signedInAt: Date.now() });

/**
 * Removes the k6 drafts an aborted iteration may have left, with a fresh token: the one of setup()
 * may have expired during a long run.
 */
export const teardown = ({ token }: Session): void => {
  const swept = sweepK6Rules(trySignIn() ?? token);
  if (swept > 0) {
    console.warn(`teardown deleted ${swept} leftover k6 draft rule(s)`);
  }
};
