import type { PricingRuleDefinitionInput } from '../domain/rule/definition/pricing-rule-definition-input.type.ts';
import { PricingRule } from '../domain/rule/pricing-rule.ts';
import type { PricingRuleSnapshot } from '../domain/rule/pricing-rule-snapshot.type.ts';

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

/** The stored state of a draft at version 1 matching `buildDefinitionInput()`. */
export const buildSnapshot = (
  overrides: Partial<PricingRuleSnapshot> = {},
): PricingRuleSnapshot => ({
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
  activatedAt: undefined,
  archivedAt: undefined,
  createdAt: new Date('2026-09-01T08:00:00Z'),
  updatedAt: new Date('2026-09-01T08:00:00Z'),
  ...overrides,
});

/** The aggregate as the repository rebuilds it from `buildSnapshot(overrides)`. */
export const buildPricingRule = (overrides: Partial<PricingRuleSnapshot> = {}): PricingRule =>
  PricingRule.reconstitute(buildSnapshot(overrides));
