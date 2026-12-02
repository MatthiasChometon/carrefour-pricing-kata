import type { AppConfigs } from '../config/app-configs.type.ts';
import { testAuthConfig } from '../auth/testing/public.ts';
import { ReportConfig } from '../report/infrastructure/config/report-config.ts';
import type { AppConfigValues } from '../shared/infrastructure/config/app-config-values.type.ts';
import { buildTestConfig } from '../shared/infrastructure/testing/test-config.builder.ts';

/** The test configuration: the shared settings tweaked per test, the slices' own sections fixed. */
export const buildTestConfigs = (overrides: Partial<AppConfigValues> = {}): AppConfigs => ({
  app: buildTestConfig(overrides),
  auth: testAuthConfig(),
  report: new ReportConfig({ bigQueryExport: null }),
});
