import type { CalendarDay } from '../calendar/calendar-day.ts';

/** What an export replaced at the destination. */
export type ExportSummary = {
  from: CalendarDay;
  to: CalendarDay;
  days: number;
  rows: number;
  exportedAt: Date;
};
