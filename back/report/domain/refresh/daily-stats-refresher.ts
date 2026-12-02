import type { CalendarDay } from '../calendar/calendar-day.ts';

/** The freshness of the daily statistics, which are a snapshot of the sales. */
export abstract class DailyStatsRefresher {
  /** Refreshes the daily statistics and returns the instant they now reflect. */
  abstract refresh(): Promise<Date>;

  /**
   * The first Paris day the daily statistics do not hold whole: every earlier day is complete
   * there. It only moves forward, with each refresh.
   */
  abstract closedUntil(): Promise<CalendarDay>;
}
