import { sweepK6Rules } from '../flows/sweep-k6-rules.ts';
import { signIn } from './sign-in.ts';

export type Session = { readonly token: string };

/** Signs in once for the whole run (see sign-in.ts). */
export const setup = (): Session => ({ token: signIn() });

/** Removes the k6 drafts an aborted iteration may have left. */
export const teardown = ({ token }: Session): void => {
  const swept = sweepK6Rules(token);
  if (swept > 0) {
    console.warn(`teardown deleted ${swept} leftover k6 draft rule(s)`);
  }
};
