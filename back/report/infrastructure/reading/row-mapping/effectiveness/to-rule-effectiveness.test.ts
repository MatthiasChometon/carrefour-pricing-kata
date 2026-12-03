import { describe, expect, it } from 'vitest';
import type { RuleEffectivenessRow } from './rule-effectiveness-row.type.ts';
import { toRuleEffectiveness } from './to-rule-effectiveness.ts';

const row = (overrides: Partial<RuleEffectivenessRow> = {}): RuleEffectivenessRow => ({
  total: '1',
  pricing_rule_id: '7',
  name: 'Winter -10%',
  kind: 'percentage',
  status: 'active',
  segment_code: null,
  lines: '2',
  units: '3',
  revenue_cents: '1350',
  attributed_revenue_cents: '1125',
  discount_cents: '150',
  sales: '2',
  average_basket_cents: '675',
  eligible_sales: '4',
  usage_rate: '0.5000',
  ...overrides,
});

describe('toRuleEffectiveness', () => {
  it('reads the bigint and numeric strings pg returns', () => {
    expect(toRuleEffectiveness(row())).toMatchObject({
      ruleId: 7,
      kind: 'percentage',
      status: 'active',
      revenueCents: 1350,
      attributedRevenueCents: 1125,
      averageBasketCents: 675,
      usageRate: 0.5,
    });
  });

  it('keeps the figures without a sale missing', () => {
    expect(
      toRuleEffectiveness(row({ average_basket_cents: null, usage_rate: null })),
    ).toMatchObject({ averageBasketCents: null, usageRate: null });
  });

  it('refuses a kind the reports do not know, rather than publishing it', () => {
    expect(() => toRuleEffectiveness(row({ kind: 'bundle' }))).toThrow(/unknown kind "bundle"/);
  });

  it('refuses a draft, which never applied to a sale', () => {
    expect(() => toRuleEffectiveness(row({ status: 'draft' }))).toThrow(/status "draft"/);
  });
});
