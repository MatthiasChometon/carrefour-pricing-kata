import { loadAuthConfig } from '../auth/infrastructure/config/load-auth-config.ts';
import { loadReportConfig } from '../report/infrastructure/config/load-report-config.ts';
import { InvalidConfigError } from '../shared/infrastructure/config/loading/invalid-config.error.ts';
import { loadAppConfig } from '../shared/infrastructure/config/loading/load-app-config.ts';
import type { AppConfigs } from './app-configs.type.ts';

/**
 * Reads every section from the environment. Each section validates its own variables; the
 * problems of all sections are reported together, so one start shows every mistake.
 */
export const loadConfig = (environment: NodeJS.ProcessEnv): AppConfigs => {
  const issues: string[] = [];
  const read = <T>(load: (environment: NodeJS.ProcessEnv) => T): T | undefined => {
    try {
      return load(environment);
    } catch (error) {
      if (!(error instanceof InvalidConfigError)) {
        throw error;
      }
      issues.push(...error.issues);
      return undefined;
    }
  };
  const app = read(loadAppConfig);
  const auth = read(loadAuthConfig);
  const report = read(loadReportConfig);
  if (app === undefined || auth === undefined || report === undefined) {
    throw new InvalidConfigError(issues);
  }
  return { app, auth, report };
};
