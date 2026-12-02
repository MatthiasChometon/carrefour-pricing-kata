import type { DailyRuleActivity } from '../../../../domain/exporter/daily-rule-activity.type.ts';
import type { DailyActivityRow } from './daily-activity-row.type.ts';

/** bigint columns arrive as strings; every count and sum here fits a JavaScript number. */
export const toDailyRuleActivity = (row: DailyActivityRow): DailyRuleActivity => ({
  day: row.day,
  ruleId: Number(row.pricing_rule_id),
  segmentCode: row.segment_code,
  lines: Number(row.lines),
  units: Number(row.units),
  revenueCents: Number(row.revenue_cents),
  discountCents: Number(row.discount_cents),
  sales: Number(row.sales),
  basketCents: Number(row.basket_cents),
  eligibleSales: Number(row.eligible_sales),
});
