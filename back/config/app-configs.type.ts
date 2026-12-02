import type { AuthConfig } from '../auth/infrastructure/config/auth-config.ts';
import type { ReportConfig } from '../report/infrastructure/config/report-config.ts';
import type { AppConfig } from '../shared/infrastructure/config/app-config.ts';

/** Every section of the configuration: the shared settings and those of each slice that has some. */
export type AppConfigs = {
  readonly app: AppConfig;
  readonly auth: AuthConfig;
  readonly report: ReportConfig;
};
