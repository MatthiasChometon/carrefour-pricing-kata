import * as Sentry from '@sentry/nextjs';
import { NO_PERSONAL_DATA } from '@/shared/monitoring/no-personal-data';
import { publicEnv } from '@/shared/env/public-env';

// Off unless a public DSN is configured. No session replay, no personal data.
if (publicEnv.NEXT_PUBLIC_SENTRY_DSN !== undefined) {
  Sentry.init({
    dsn: publicEnv.NEXT_PUBLIC_SENTRY_DSN,
    dataCollection: NO_PERSONAL_DATA,
    tracesSampleRate: 0.1,
  });
}

/** Traces client-side navigations (a no-op while Sentry is off). */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
