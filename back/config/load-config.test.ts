import { describe, expect, it } from 'vitest';
import { InvalidConfigError } from '../shared/infrastructure/config/loading/invalid-config.error.ts';
import { loadConfig } from './load-config.ts';

describe('loadConfig', () => {
  it('reads the shared section and the section of each slice', () => {
    const configs = loadConfig({
      DATABASE_URL: 'postgres://oneprice:oneprice@127.0.0.1:5440/oneprice',
      JWT_SECRET: 'a'.repeat(32),
      TURNSTILE_ENABLED: 'false',
      BIGQUERY_PROJECT_ID: 'oneprice-data',
      BIGQUERY_DATASET: 'pricing_reports',
    });

    expect(configs.app.values.database.url).toContain('5440');
    expect(configs.auth.values.captcha).toEqual({ enabled: false });
    expect(configs.report.values.bigQueryExport).toMatchObject({ projectId: 'oneprice-data' });
  });

  it('reports the problems of every section at once', () => {
    const load = (): unknown => loadConfig({ BIGQUERY_PROJECT_ID: 'oneprice-data' });

    expect(load).toThrow(InvalidConfigError);
    expect(load).toThrow(/- DATABASE_URL: [\s\S]*- JWT_SECRET: [\s\S]*- BIGQUERY_DATASET: /);
  });
});
