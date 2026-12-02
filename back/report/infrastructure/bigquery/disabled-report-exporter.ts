import { ReportExportDisabledError } from '../../domain/exporter/report-export-disabled.error.ts';
import { ReportExporter } from '../../domain/exporter/report-exporter.ts';

/**
 * Stands in when BigQuery is not configured: the API still starts, and an export says plainly
 * that it is off (503) instead of pretending to have exported anything.
 */
export class DisabledReportExporter extends ReportExporter {
  replaceDays(): Promise<void> {
    return Promise.reject(new ReportExportDisabledError());
  }
}
