import { DomainError } from '../../../shared/domain/domain-error.ts';

/** No export destination is configured (BIGQUERY_PROJECT_ID and BIGQUERY_DATASET unset). */
export class ReportExportDisabledError extends DomainError {
  readonly kind = 'unavailable';
  readonly code = 'report_export_disabled';

  constructor() {
    super('The report export is disabled: no BigQuery project and dataset are configured.');
  }
}
