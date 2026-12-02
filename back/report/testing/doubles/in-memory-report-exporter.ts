import { addDays, type CalendarDay } from '../../domain/calendar/calendar-day.ts';
import type { DailyActivityExport } from '../../domain/exporter/daily-activity-export.type.ts';
import type { DailyRuleActivity } from '../../domain/exporter/daily-rule-activity.type.ts';
import { ReportExporter } from '../../domain/exporter/report-exporter.ts';

/**
 * A warehouse in memory with the contract of the port: each day of a batch is replaced whole, a
 * day without rows is emptied. Tests read what it holds and every batch it received; never GCP.
 */
export class InMemoryReportExporter extends ReportExporter {
  readonly batches: DailyActivityExport[] = [];
  private readonly days = new Map<CalendarDay, readonly DailyRuleActivity[]>();

  replaceDays(batch: DailyActivityExport): Promise<void> {
    this.batches.push(batch);
    for (let day = batch.from; day < batch.to; day = addDays(day, 1)) {
      const rows = batch.rows.filter((row) => row.day === day);
      if (rows.length === 0) {
        this.days.delete(day);
      } else {
        this.days.set(day, rows);
      }
    }
    return Promise.resolve();
  }

  /** Every row held, by day. */
  rows(): DailyRuleActivity[] {
    return [...this.days.keys()].sort().flatMap((day) => this.days.get(day) ?? []);
  }
}
