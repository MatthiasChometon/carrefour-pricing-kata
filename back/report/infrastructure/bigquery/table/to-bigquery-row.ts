import type { DailyRuleActivity } from '../../../domain/exporter/daily-rule-activity.type.ts';
import type { BigQueryRow } from './bigquery-row.type.ts';

export const toBigQueryRow = (row: DailyRuleActivity, exportedAt: Date): BigQueryRow => ({
  sales_day: row.day,
  pricing_rule_id: row.ruleId,
  segment_code: row.segmentCode,
  lines: row.lines,
  units: row.units,
  revenue_cents: row.revenueCents,
  discount_cents: row.discountCents,
  sales: row.sales,
  basket_cents: row.basketCents,
  eligible_sales: row.eligibleSales,
  exported_at: exportedAt.toISOString(),
});
