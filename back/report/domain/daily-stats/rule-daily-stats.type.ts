import type { CalendarDay } from '../calendar/calendar-day.ts';
import type { DailyStatsSnapshot } from './daily-stats-snapshot.type.ts';

/** One entry per day of [from, to), as fresh as `refreshedAt`. */
export type RuleDailyStats = DailyStatsSnapshot & {
  ruleId: number;
  from: CalendarDay;
  to: CalendarDay;
};
