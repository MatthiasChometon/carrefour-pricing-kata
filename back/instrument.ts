import * as Sentry from '@sentry/nestjs';
import { join } from 'node:path';
import { loadAppConfig } from './shared/infrastructure/config/loading/load-app-config.ts';
import { loadEnvFileIfPresent } from './shared/infrastructure/config/loading/load-env-file.ts';
import { buildSentryOptions } from './shared/infrastructure/observability/sentry/sentry-options.ts';

/**
 * Starts Sentry before the app is loaded. ESM links every static import before running any code,
 * so importing this file from main.ts would come too late for Sentry to instrument Nest, Express
 * and pg: it is preloaded with `node --import ./dist/instrument.js dist/main.js` (pnpm start), as
 * the Sentry ESM guide says. It imports no Nest module itself. Without SENTRY_DSN it does nothing;
 * on an invalid configuration it does nothing either and lets main.ts report the errors.
 */
const initSentry = (): void => {
  loadEnvFileIfPresent(join(process.cwd(), '.env'));
  const config = tryLoadConfig();
  if (config?.values.sentry.enabled === true) {
    Sentry.init(buildSentryOptions(config.values.sentry));
  }
};

const tryLoadConfig = (): ReturnType<typeof loadAppConfig> | undefined => {
  try {
    return loadAppConfig(process.env);
  } catch {
    return undefined;
  }
};

initSentry();
