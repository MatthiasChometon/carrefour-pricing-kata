import type { RuleEffectiveness } from '../../../../domain/effectiveness/rule-effectiveness.type.ts';
import type { RuleEffectivenessRow } from './rule-effectiveness-row.type.ts';

/** Sums of integer cents stay far below 2^53 at this scale, so Number() loses nothing. */
export const toRuleEffectiveness = (
  row: Omit<RuleEffectivenessRow, 'total'>,
): RuleEffectiveness => ({
  ruleId: Number(row.pricing_rule_id),
  name: row.name,
  kind: row.kind,
  status: row.status,
  segmentCode: row.segment_code,
  lines: Number(row.lines),
  units: Number(row.units),
  revenueCents: Number(row.revenue_cents),
  discountCents: Number(row.discount_cents),
  sales: Number(row.sales),
  averageBasketCents: nullableNumber(row.average_basket_cents),
  eligibleSales: Number(row.eligible_sales),
  usageRate: nullableNumber(row.usage_rate),
});

const nullableNumber = (value: string | null): number | null =>
  value === null ? null : Number(value);
