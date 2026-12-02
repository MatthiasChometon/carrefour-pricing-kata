import { BigQuery } from '@google-cloud/bigquery';
import type { AppConfigValues } from '../../../shared/infrastructure/config/app-config-values.type.ts';
import type { ReportExporter } from '../../domain/report-exporter.ts';
import { BigQueryReportExporter } from './bigquery-report-exporter.ts';
import { DisabledReportExporter } from './disabled-report-exporter.ts';

/**
 * BigQuery when a project and a dataset are configured, the disabled exporter otherwise. The
 * client finds its credentials itself (Application Default Credentials: the key file named by
 * GOOGLE_APPLICATION_CREDENTIALS, gcloud's user login, or the attached service account) and
 * makes no call before the first export.
 */
export const createReportExporter = (
  settings: AppConfigValues['bigQueryExport'],
): ReportExporter =>
  settings === null
    ? new DisabledReportExporter()
    : new BigQueryReportExporter(
        new BigQuery({ projectId: settings.projectId, location: settings.location }).dataset(
          settings.datasetId,
        ),
        settings.tableId,
        settings.location,
      );
