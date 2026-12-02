import type { CalendarDay } from '../../../domain/calendar/calendar-day.ts';
import type { DailyRuleActivity } from '../../../domain/exporter/daily-rule-activity.type.ts';

/** The rows of each day, in their order: one load job per day. */
export const groupByDay = (
  rows: readonly DailyRuleActivity[],
): Map<CalendarDay, DailyRuleActivity[]> => {
  const byDay = new Map<CalendarDay, DailyRuleActivity[]>();
  for (const row of rows) {
    byDay.set(row.day, [...(byDay.get(row.day) ?? []), row]);
  }
  return byDay;
};
