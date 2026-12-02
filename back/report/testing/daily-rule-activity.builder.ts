import type { DailyRuleActivity } from '../domain/exporter/daily-rule-activity.type.ts';

/** One rule on one Paris day for the standard segment: two discounted lines on one receipt. */
export const buildDailyRuleActivity = (
  overrides: Partial<DailyRuleActivity> = {},
): DailyRuleActivity => ({
  day: '2026-11-30',
  ruleId: 7,
  segmentCode: 'standard',
  lines: 2,
  units: 3,
  revenueCents: 1_215,
  discountCents: 135,
  sales: 1,
  basketCents: 1_215,
  eligibleSales: 4,
  ...overrides,
});
