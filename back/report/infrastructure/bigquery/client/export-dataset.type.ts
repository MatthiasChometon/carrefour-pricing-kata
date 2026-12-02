import type { TableMetadata } from '@google-cloud/bigquery';
import type { ExportTable } from './export-table.type.ts';

/** The dataset side of the client calls the exporter makes; see ExportTable. */
export type ExportDataset = {
  table(id: string): ExportTable;
  createTable(id: string, options: TableMetadata): Promise<unknown>;
};
