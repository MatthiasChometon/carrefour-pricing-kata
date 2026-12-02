import type { DailyActivityExport } from './daily-activity-export.type.ts';

/**
 * Where the daily statistics are exported to (a data warehouse); an abstract class so that it
 * doubles as the Nest DI token.
 */
export abstract class ReportExporter {
  /**
   * Afterwards the destination holds exactly `rows` for each day of [from, to), whatever an
   * earlier export of those days left: exporting a day again replaces it, never duplicates it.
   */
  abstract replaceDays(batch: DailyActivityExport): Promise<void>;
}
