import { parseEnvironment } from '../../../shared/infrastructure/config/loading/parse-environment.ts';
import { ReportConfig } from './report-config.ts';
import { reportEnvironmentSchema } from './report-environment.schema.ts';

export const loadReportConfig = (environment: NodeJS.ProcessEnv): ReportConfig => {
  const env = parseEnvironment(reportEnvironmentSchema, environment);
  return new ReportConfig({
    bigQueryExport:
      env.BIGQUERY_PROJECT_ID === undefined || env.BIGQUERY_DATASET === undefined
        ? null
        : {
            projectId: env.BIGQUERY_PROJECT_ID,
            datasetId: env.BIGQUERY_DATASET,
            tableId: env.BIGQUERY_TABLE,
            location: env.BIGQUERY_LOCATION,
          },
  });
};
