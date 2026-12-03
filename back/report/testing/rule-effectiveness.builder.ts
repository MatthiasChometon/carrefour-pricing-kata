import type { RuleEffectiveness } from '../domain/effectiveness/rule-effectiveness.type.ts';

export const buildRuleEffectiveness = (
  overrides: Partial<RuleEffectiveness> = {},
): RuleEffectiveness => ({
  ruleId: 1,
  name: 'Café : -10 %',
  kind: 'percentage',
  status: 'active',
  segmentCode: null,
  lines: 0,
  units: 0,
  revenueCents: 0,
  attributedRevenueCents: 0,
  discountCents: 0,
  sales: 0,
  averageBasketCents: null,
  eligibleSales: 0,
  usageRate: null,
  ...overrides,
});
