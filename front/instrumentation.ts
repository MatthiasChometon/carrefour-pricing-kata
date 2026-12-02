import * as Sentry from '@sentry/nextjs';
import { checkStartupEnv } from './shared/env/startup-check';

/** Next.js start-up hook: stops on an invalid environment, then starts Sentry when configured. */
export const register = async (): Promise<void> => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Next.js inlines `process.env.NEXT_RUNTIME` at build time but does not set it in the server's
    // environment: pass it explicitly, or the check would skip a real server start.
    const check = checkStartupEnv({ ...process.env, NEXT_RUNTIME: process.env.NEXT_RUNTIME });
    if (check.exit) {
      console.error(check.report);
      process.exit(1);
    }
    await import('./sentry.server.config');
  }
};

/** Reports errors thrown while rendering, in Server Actions and in Route Handlers. */
export const onRequestError = Sentry.captureRequestError;
