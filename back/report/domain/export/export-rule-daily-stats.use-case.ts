import type { Clock } from '../../../shared/domain/clock.type.ts';
import { addDays, type CalendarDay, daysBetween } from '../calendar/calendar-day.ts';
import { ExportPeriodNotClosedError } from './export-period-not-closed.error.ts';
import { MAX_EXPORT_DAYS } from './export-period.constants.ts';
import type { ExportRequest } from './export-request.type.ts';
import type { ExportSummary } from './export-summary.type.ts';
import { InvalidReportPeriodError } from '../period/invalid-report-period.error.ts';
import type { ReportExporter } from '../exporter/report-exporter.ts';
import type { RuleReportReader } from '../reading/rule-report-reader.ts';
import type { DailyStatsRefresher } from '../refresh/daily-stats-refresher.ts';

/**
 * Exports the daily statistics of whole Paris days. By default the last day the daily view holds
 * whole, so that a nightly run right after the refresh needs no argument. Idempotent: exporting a
 * day again replaces what the previous export left for it.
 *
 * The closed boundary is read before the rows: it only moves forward, so the days below it are
 * still complete when the rows are read, even if a refresh ran in between.
 */
export class ExportRuleDailyStats {
  constructor(
    private readonly reader: RuleReportReader,
    private readonly refresher: DailyStatsRefresher,
    private readonly exporter: ReportExporter,
    private readonly clock: Clock,
  ) {}

  async execute({ from: requestedFrom, to: requestedTo }: ExportRequest): Promise<ExportSummary> {
    const closedUntil = await this.refresher.closedUntil();
    const to = requestedTo ?? closedUntil;
    const from = requestedFrom ?? addDays(to, -1);
    checkExportDays(from, to, closedUntil);
    const rows = await this.reader.dailyActivity(from, to);
    const exportedAt = this.clock();
    await this.exporter.replaceDays({ from, to, rows, exportedAt });
    return { from, to, days: daysBetween(from, to), rows: rows.length, exportedAt };
  }
}

const checkExportDays = (from: CalendarDay, to: CalendarDay, closedUntil: CalendarDay): void => {
  const days = daysBetween(from, to);
  if (days <= 0) {
    throw new InvalidReportPeriodError('`from` must be before `to`.');
  }
  if (days > MAX_EXPORT_DAYS) {
    throw new InvalidReportPeriodError(`An export covers at most ${MAX_EXPORT_DAYS} days.`);
  }
  if (daysBetween(closedUntil, to) > 0) {
    throw new ExportPeriodNotClosedError(closedUntil);
  }
};
