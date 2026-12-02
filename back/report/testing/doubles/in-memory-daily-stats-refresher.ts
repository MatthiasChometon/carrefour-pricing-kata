import type { CalendarDay } from '../../domain/calendar/calendar-day.ts';
import { DailyStatsRefresher } from '../../domain/refresh/daily-stats-refresher.ts';
import { REFRESHED_AT } from '../report-clock.ts';

/** Counts the refreshes; the closed boundary is whatever the test sets. */
export class InMemoryDailyStatsRefresher extends DailyStatsRefresher {
  refreshes = 0;

  /** The day after the last whole day of the view: by default the day of REPORT_NOW. */
  constructor(public closedUntilDay: CalendarDay = '2026-12-01') {
    super();
  }

  refresh(): Promise<Date> {
    this.refreshes += 1;
    return Promise.resolve(REFRESHED_AT);
  }

  closedUntil(): Promise<CalendarDay> {
    return Promise.resolve(this.closedUntilDay);
  }
}
