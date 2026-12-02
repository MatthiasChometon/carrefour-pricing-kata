import type { JobLoadMetadata, TableMetadata } from '@google-cloud/bigquery';

/**
 * The few calls of the BigQuery client the exporter makes. The client's Dataset and Table
 * satisfy it as they are; tests pass a fake, so no test ever reaches Google Cloud.
 */
export type ExportTable = {
  exists(): Promise<[boolean, ...unknown[]]>;
  load(source: string, metadata: JobLoadMetadata): Promise<unknown>;
  delete(): Promise<unknown>;
};

export type ExportDataset = {
  table(id: string): ExportTable;
  createTable(id: string, options: TableMetadata): Promise<unknown>;
};
