import type { DailyRuleStats } from '../domain/daily-stats/daily-rule-stats.type.ts';

/**
 * The figures of `count` coffees (4.50 €) at 10 % on one day, the rule alone on each line: it is
 * credited all of their revenue.
 */
export const buildTenPercentCoffees = (count: number): Omit<DailyRuleStats, 'day'> => ({
  lines: count,
  units: count,
  revenueCents: 405 * count,
  attributedRevenueCents: 405 * count,
  discountCents: 45 * count,
});
