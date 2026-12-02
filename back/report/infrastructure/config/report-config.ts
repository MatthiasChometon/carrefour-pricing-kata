import type { BigQueryExportConfig } from './bigquery-export-config.type.ts';

export type ReportConfigValues = {
  /** null when the export is disabled. */
  readonly bigQueryExport: BigQueryExportConfig | null;
};

/** The validated, frozen settings of the report slice; the class doubles as the injection token. */
export class ReportConfig {
  readonly values: ReportConfigValues;

  constructor(values: ReportConfigValues) {
    this.values = Object.freeze(values);
  }
}
