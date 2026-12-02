import type { PricingRuleDefinitionInput } from '../domain/rule/pricing-rule-definition.type.ts';
import type { PricingRule } from '../domain/rule/pricing-rule.type.ts';

/** A valid input: 10 % off product 1, all of October 2026 (Paris), no window. */
export const buildDefinitionInput = (
  overrides: Partial<PricingRuleDefinitionInput> = {},
): PricingRuleDefinitionInput => ({
  name: 'Coffee -10 %',
  description: undefined,
  discount: { kind: 'percentage', percentageOff: 10 },
  target: { productId: 1, categoryId: undefined },
  segmentCode: undefined,
  validFrom: new Date('2026-09-30T22:00:00Z'),
  validUntil: new Date('2026-10-31T23:00:00Z'),
  priority: 10,
  stackable: false,
  windows: [],
  ...overrides,
});

/** A stored draft at version 1 matching `buildDefinitionInput()`. */
export const buildPricingRule = (overrides: Partial<PricingRule> = {}): PricingRule => ({
  id: 1,
  name: 'Coffee -10 %',
  description: undefined,
  discount: { kind: 'percentage', percentageOff: 10 },
  target: { type: 'product', productId: 1 },
  segmentCode: undefined,
  validFrom: new Date('2026-09-30T22:00:00Z'),
  validUntil: new Date('2026-10-31T23:00:00Z'),
  priority: 10,
  stackable: false,
  windows: [],
  status: 'draft',
  version: 1,
  createdAt: new Date('2026-09-01T08:00:00Z'),
  updatedAt: new Date('2026-09-01T08:00:00Z'),
  ...overrides,
});
