import * as Sentry from '@sentry/nextjs';
import { NO_PERSONAL_DATA } from '@/shared/monitoring/no-personal-data';
import { parseServerEnv } from '@/shared/env/server-env/server-env.schema';

// Parsed here, at server start-up, so a wrong setting stops the process before the first request.
const env = parseServerEnv(process.env);

// Off unless a DSN is configured: local runs and CI never send anything.
if (env.SENTRY_DSN !== undefined) {
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
    dataCollection: NO_PERSONAL_DATA,
    tracesSampleRate: 0.1,
  });
}
