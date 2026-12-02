import * as Sentry from '@sentry/nextjs';

/** Next.js start-up hook: validates the server environment and starts Sentry when configured. */
export const register = async (): Promise<void> => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }
};

/** Reports errors thrown while rendering, in Server Actions and in Route Handlers. */
export const onRequestError = Sentry.captureRequestError;
