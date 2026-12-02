import type { CalendarDay } from '../calendar/calendar-day.ts';

/** Paris days to export, `from` included and `to` excluded; either may be left out. */
export type ExportRequest = {
  from?: CalendarDay;
  to?: CalendarDay;
};
