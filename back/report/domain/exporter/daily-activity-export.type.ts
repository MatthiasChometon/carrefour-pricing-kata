import type { CalendarDay } from '../calendar/calendar-day.ts';
import type { DailyRuleActivity } from './daily-rule-activity.type.ts';

/**
 * Every row of the Paris days [from, to): a day without a row exported nothing, and must end up
 * empty at the destination too.
 */
export type DailyActivityExport = {
  from: CalendarDay;
  to: CalendarDay;
  rows: readonly DailyRuleActivity[];
  exportedAt: Date;
};
