import { addDays, type CalendarDay } from '../../domain/calendar-day.ts';
import type { DailyActivityExport } from '../../domain/daily-activity-export.type.ts';
import type { DailyRuleActivity } from '../../domain/daily-rule-activity.type.ts';
import { ReportExporter } from '../../domain/report-exporter.ts';
import type { BigQueryRow } from './bigquery-row.type.ts';
import type { ExportDataset } from './export-dataset.type.ts';
import { hasApiErrorCode } from './has-api-error-code.ts';
import { partitionOf } from './partition-of.ts';
import {
  RULE_DAILY_STATS_FIELDS,
  RULE_DAILY_STATS_TABLE,
} from './rule-daily-stats-table.schema.ts';
import { toBigQueryRow } from './to-bigquery-row.ts';
import { withNdjsonFile } from './with-ndjson-file.ts';

const NOT_FOUND = 404;
const ALREADY_EXISTS = 409;

/**
 * Replaces each exported day as one partition: a load job into the partition decorator with
 * WRITE_TRUNCATE swaps the day atomically (readers see the old rows or the new ones, never a
 * mix), costs no query bytes and leaves no streaming buffer behind. A day without rows has its
 * partition deleted instead, a load needing at least one row. Days are loaded one after the
 * other: a failure leaves the earlier days exported and the later ones as they were, and running
 * the same export again finishes the job.
 */
export class BigQueryReportExporter extends ReportExporter {
  constructor(
    private readonly dataset: ExportDataset,
    private readonly tableId: string,
    private readonly location: string,
  ) {
    super();
  }

  async replaceDays({ from, to, rows, exportedAt }: DailyActivityExport): Promise<void> {
    await this.ensureTable();
    const rowsOfDay = groupByDay(rows);
    for (let day = from; day < to; day = addDays(day, 1)) {
      const dayRows = rowsOfDay.get(day) ?? [];
      if (dayRows.length === 0) {
        await this.clearDay(day);
      } else {
        await this.loadDay(
          day,
          dayRows.map((row) => toBigQueryRow(row, exportedAt)),
        );
      }
    }
  }

  /** Two exports may race to create the table: the loser finds it created. */
  private async ensureTable(): Promise<void> {
    const [exists] = await this.dataset.table(this.tableId).exists();
    if (exists) return;
    try {
      await this.dataset.createTable(this.tableId, {
        ...RULE_DAILY_STATS_TABLE,
        location: this.location,
      });
    } catch (error) {
      if (!hasApiErrorCode(error, ALREADY_EXISTS)) throw error;
    }
  }

  private async loadDay(day: CalendarDay, rows: readonly BigQueryRow[]): Promise<void> {
    await withNdjsonFile(rows, (path) =>
      this.dataset.table(partitionOf(this.tableId, day)).load(path, {
        sourceFormat: 'NEWLINE_DELIMITED_JSON',
        writeDisposition: 'WRITE_TRUNCATE',
        createDisposition: 'CREATE_NEVER',
        schema: { fields: [...RULE_DAILY_STATS_FIELDS] },
        location: this.location,
      }),
    );
  }

  private async clearDay(day: CalendarDay): Promise<void> {
    try {
      await this.dataset.table(partitionOf(this.tableId, day)).delete();
    } catch (error) {
      if (!hasApiErrorCode(error, NOT_FOUND)) throw error;
    }
  }
}

const groupByDay = (rows: readonly DailyRuleActivity[]): Map<CalendarDay, DailyRuleActivity[]> => {
  const byDay = new Map<CalendarDay, DailyRuleActivity[]>();
  for (const row of rows) {
    byDay.set(row.day, [...(byDay.get(row.day) ?? []), row]);
  }
  return byDay;
};
