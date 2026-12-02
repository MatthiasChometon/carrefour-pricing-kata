import { describe, expect, it } from 'vitest';
import { loadReportConfig } from './load-report-config.ts';

describe('loadReportConfig', () => {
  it('keeps the BigQuery export off by default', () => {
    expect(loadReportConfig({}).values).toEqual({ bigQueryExport: null });
  });

  it('enables the BigQuery export with a project and a dataset', () => {
    const { values } = loadReportConfig({
      BIGQUERY_PROJECT_ID: 'oneprice-data',
      BIGQUERY_DATASET: 'pricing_reports',
    });

    expect(values.bigQueryExport).toEqual({
      projectId: 'oneprice-data',
      datasetId: 'pricing_reports',
      tableId: 'rule_daily_stats',
      location: 'EU',
    });
  });

  it.each([
    [{ BIGQUERY_PROJECT_ID: 'oneprice-data' }, /BIGQUERY_DATASET: .*set both, or neither/],
    [{ BIGQUERY_DATASET: 'pricing_reports' }, /BIGQUERY_DATASET: .*set both, or neither/],
    [
      { BIGQUERY_PROJECT_ID: 'oneprice-data', BIGQUERY_DATASET: 'reports', BIGQUERY_TABLE: 't$1' },
      /BIGQUERY_TABLE/,
    ],
    [{ GOOGLE_APPLICATION_CREDENTIALS: '/nowhere/key.json' }, /GOOGLE_APPLICATION_CREDENTIALS/],
  ])('refuses an incomplete or invalid BigQuery setting (%o)', (environment, message) => {
    expect(() => loadReportConfig(environment)).toThrow(message);
  });
});
