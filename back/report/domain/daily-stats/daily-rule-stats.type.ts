import type { CalendarDay } from '../calendar/calendar-day.ts';

/** What a rule did on one Paris day; zeros on a day it discounted nothing. */
export type DailyRuleStats = {
  day: CalendarDay;
  lines: number;
  units: number;
  revenueCents: number;
  attributedRevenueCents: number;
  discountCents: number;
};
