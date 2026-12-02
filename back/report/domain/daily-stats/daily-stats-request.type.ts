import type { CalendarDay } from '../calendar/calendar-day.ts';

/** Days of Europe/Paris, `from` included and `to` excluded; either may be left out. */
export type DailyStatsRequest = {
  ruleId: number;
  from?: CalendarDay;
  to?: CalendarDay;
};
