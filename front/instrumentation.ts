import * as Sentry from '@sentry/nextjs';
import { checkStartupEnv } from './shared/env/startup-check';

/** Next.js start-up hook: stops on an invalid environment, then starts Sentry when configured. */
export const register = async (): Promise<void> => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const check = checkStartupEnv(process.env);
    if (check.exit) {
      console.error(check.report);
      process.exit(1);
    }
    await import('./sentry.server.config');
  }
};

/** Reports errors thrown while rendering, in Server Actions and in Route Handlers. */
export const onRequestError = Sentry.captureRequestError;
