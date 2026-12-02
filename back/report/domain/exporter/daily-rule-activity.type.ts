import type { CalendarDay } from '../calendar/calendar-day.ts';

/**
 * What a rule did on one Paris day for one customer segment: the grain of the daily view. The
 * sums are additive, so a warehouse can rebuild any report from them (usage rate = sales /
 * eligible sales, average basket = basket / sales).
 */
export type DailyRuleActivity = {
  day: CalendarDay;
  ruleId: number;
  segmentCode: string;
  lines: number;
  units: number;
  revenueCents: number;
  discountCents: number;
  sales: number;
  basketCents: number;
  eligibleSales: number;
};
