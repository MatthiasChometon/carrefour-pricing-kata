/** Where the daily report statistics are exported. */
export type BigQueryExportConfig = {
  readonly projectId: string;
  readonly datasetId: string;
  readonly tableId: string;
  readonly location: string;
};
