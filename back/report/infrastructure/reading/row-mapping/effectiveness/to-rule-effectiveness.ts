import {
  isReportedRuleKind,
  isReportedRuleStatus,
  type ReportedRuleKind,
  type ReportedRuleStatus,
} from '../../../../domain/directory/reported-rule-vocabulary.ts';
import type { RuleEffectiveness } from '../../../../domain/effectiveness/rule-effectiveness.type.ts';
import type { RuleEffectivenessRow } from './rule-effectiveness-row.type.ts';

/** Sums of integer cents stay far below 2^53 at this scale, so Number() loses nothing. */
export const toRuleEffectiveness = (
  row: Omit<RuleEffectivenessRow, 'total'>,
): RuleEffectiveness => ({
  ruleId: Number(row.pricing_rule_id),
  name: row.name,
  kind: reportedKindOf(row),
  status: reportedStatusOf(row),
  segmentCode: row.segment_code,
  lines: Number(row.lines),
  units: Number(row.units),
  revenueCents: Number(row.revenue_cents),
  attributedRevenueCents: Number(row.attributed_revenue_cents),
  discountCents: Number(row.discount_cents),
  sales: Number(row.sales),
  averageBasketCents: nullableNumber(row.average_basket_cents),
  eligibleSales: Number(row.eligible_sales),
  usageRate: nullableNumber(row.usage_rate),
});

/**
 * Never expected to throw. `kind` is the enum pricing_rule_kind of migration 0003, the words of
 * REPORTED_RULE_KINDS. A draft is never reported: rule_effectiveness_summed (migration 0012, its
 * final `where`) keeps a rule only once activated (`activated_at is not null`) or when a line of
 * the period applied it, and only an active rule is ever applied. A throw means the schema and the
 * reports drifted apart, which must fail loudly rather than publish an unknown word.
 */
const reportedKindOf = ({
  pricing_rule_id,
  kind,
}: Pick<RuleEffectivenessRow, 'pricing_rule_id' | 'kind'>): ReportedRuleKind => {
  if (!isReportedRuleKind(kind)) {
    throw new Error(`pricing_rule ${pricing_rule_id} has the unknown kind "${kind}".`);
  }
  return kind;
};

const reportedStatusOf = ({
  pricing_rule_id,
  status,
}: Pick<RuleEffectivenessRow, 'pricing_rule_id' | 'status'>): ReportedRuleStatus => {
  if (!isReportedRuleStatus(status)) {
    throw new Error(`pricing_rule ${pricing_rule_id} is reported with the status "${status}".`);
  }
  return status;
};

const nullableNumber = (value: string | null): number | null =>
  value === null ? null : Number(value);
