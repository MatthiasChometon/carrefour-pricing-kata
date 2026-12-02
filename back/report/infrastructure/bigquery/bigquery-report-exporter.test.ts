import { readFile } from 'node:fs/promises';
import type { JobLoadMetadata, TableMetadata } from '@google-cloud/bigquery';
import { describe, expect, it } from 'vitest';
import { buildDailyRuleActivity } from '../../testing/daily-rule-activity.builder.ts';
import { BigQueryReportExporter } from './bigquery-report-exporter.ts';
import type { ExportDataset } from './client/export-dataset.type.ts';
import type { ExportTable } from './client/export-table.type.ts';

type Call =
  | { kind: 'create'; id: string; options: TableMetadata }
  | { kind: 'load'; id: string; lines: unknown[]; metadata: JobLoadMetadata }
  | { kind: 'delete'; id: string };

const apiError = (code: number): Error => Object.assign(new Error(`API ${code}`), { code });

/** Records what the exporter asks of BigQuery; no request ever leaves the process. */
class FakeDataset implements ExportDataset {
  readonly calls: Call[] = [];
  tableExists = false;
  createError: Error | null = null;
  deleteError: Error | null = null;

  table(id: string): ExportTable {
    return {
      exists: () => Promise.resolve([this.tableExists]),
      load: async (source, metadata) => {
        const text = await readFile(source, 'utf8');
        const lines = text.split('\n').map((line): unknown => JSON.parse(line) as unknown);
        this.calls.push({ kind: 'load', id, lines, metadata });
      },
      delete: () => {
        this.calls.push({ kind: 'delete', id });
        return this.deleteError === null ? Promise.resolve() : Promise.reject(this.deleteError);
      },
    };
  }

  createTable(id: string, options: TableMetadata): Promise<unknown> {
    this.calls.push({ kind: 'create', id, options });
    return this.createError === null ? Promise.resolve() : Promise.reject(this.createError);
  }
}

const EXPORTED_AT = new Date('2026-12-01T05:00:00.000Z');

const exportDays = (
  dataset: FakeDataset,
  rows = [buildDailyRuleActivity({ day: '2026-11-29', ruleId: 3 })],
): Promise<void> =>
  new BigQueryReportExporter(dataset, 'rule_daily_stats').replaceDays({
    from: '2026-11-29',
    to: '2026-12-01',
    rows,
    exportedAt: EXPORTED_AT,
  });

describe('BigQueryReportExporter', () => {
  it('creates the table partitioned by day and clustered by rule on the first export', async () => {
    // Arrange
    const dataset = new FakeDataset();

    // Act
    await exportDays(dataset);

    // Assert
    expect(dataset.calls[0]).toMatchObject({
      kind: 'create',
      id: 'rule_daily_stats',
      options: {
        timePartitioning: { type: 'DAY', field: 'sales_day' },
        clustering: { fields: ['pricing_rule_id'] },
      },
    });
  });

  it('leaves an existing table as it is', async () => {
    // Arrange
    const dataset = new FakeDataset();
    dataset.tableExists = true;

    // Act
    await exportDays(dataset);

    // Assert
    expect(dataset.calls.map((call) => call.kind)).not.toContain('create');
  });

  it('accepts losing the race to create the table', async () => {
    // Arrange
    const dataset = new FakeDataset();
    dataset.createError = apiError(409);

    // Act
    const exporting = exportDays(dataset);

    // Assert
    await expect(exporting).resolves.toBeUndefined();
  });

  it('replaces a day with rows by truncating its partition with a load job', async () => {
    // Arrange
    const dataset = new FakeDataset();
    dataset.tableExists = true;

    // Act
    await exportDays(dataset);

    // Assert
    expect(dataset.calls[0]).toMatchObject({
      kind: 'load',
      id: 'rule_daily_stats$20261129',
      lines: [
        {
          sales_day: '2026-11-29',
          pricing_rule_id: 3,
          segment_code: 'standard',
          lines: 2,
          units: 3,
          revenue_cents: 1_215,
          discount_cents: 135,
          sales: 1,
          basket_cents: 1_215,
          eligible_sales: 4,
          exported_at: '2026-12-01T05:00:00.000Z',
        },
      ],
      metadata: {
        sourceFormat: 'NEWLINE_DELIMITED_JSON',
        writeDisposition: 'WRITE_TRUNCATE',
        createDisposition: 'CREATE_NEVER',
      },
    });
  });

  it('empties a day without rows by deleting its partition', async () => {
    // Arrange
    const dataset = new FakeDataset();
    dataset.tableExists = true;

    // Act
    await exportDays(dataset);

    // Assert
    expect(dataset.calls[1]).toEqual({ kind: 'delete', id: 'rule_daily_stats$20261130' });
  });

  it('treats a partition that never existed as already empty', async () => {
    // Arrange
    const dataset = new FakeDataset();
    dataset.tableExists = true;
    dataset.deleteError = apiError(404);

    // Act
    const exporting = exportDays(dataset);

    // Assert
    await expect(exporting).resolves.toBeUndefined();
  });

  it('lets any other BigQuery failure through', async () => {
    // Arrange
    const dataset = new FakeDataset();
    dataset.tableExists = true;
    dataset.deleteError = apiError(403);

    // Act
    const exporting = exportDays(dataset);

    // Assert
    await expect(exporting).rejects.toMatchObject({ code: 403 });
  });
});
