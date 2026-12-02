import { EnvError } from './env-error';
import { BUILD_PHASE } from './production-runtime';
import { parsePublicEnv } from './public-env/public-env.schema';
import { parseServerEnv } from './server-env/server-env.schema';

/** What the server does with its environment when it starts. */
export type StartupCheck =
  { readonly exit: false } | { readonly exit: true; readonly report: string };

const CONTINUE: StartupCheck = { exit: false };

/**
 * Decides whether the Node.js server must stop at start-up: only a real server start is judged
 * (not the Edge runtime, not `next build`), and the report names the faulty variables, never a value.
 */
export const checkStartupEnv = (source: Record<string, string | undefined>): StartupCheck => {
  if (source['NEXT_RUNTIME'] !== 'nodejs' || source['NEXT_PHASE'] === BUILD_PHASE) {
    return CONTINUE;
  }
  try {
    parsePublicEnv(source);
    parseServerEnv(source);
    return CONTINUE;
  } catch (error) {
    if (error instanceof EnvError) {
      return { exit: true, report: error.message };
    }
    throw error;
  }
};
