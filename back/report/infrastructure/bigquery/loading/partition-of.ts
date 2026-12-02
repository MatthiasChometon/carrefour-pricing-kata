import type { CalendarDay } from '../../../domain/calendar/calendar-day.ts';

/** The partition decorator of a day: `rule_daily_stats$20261130` addresses that day alone. */
export const partitionOf = (tableId: string, day: CalendarDay): string =>
  `${tableId}$${day.replaceAll('-', '')}`;
