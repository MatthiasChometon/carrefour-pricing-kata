import { describe, expect, it } from 'vitest';
import { allowedSourcesOf, type TargetStatus } from './pricing-rule-lifecycle.ts';
import type { PricingRuleStatus } from './pricing-rule-status.ts';

describe('pricing rule lifecycle', () => {
  it.each<[PricingRuleStatus, TargetStatus, boolean]>([
    ['draft', 'active', true],
    ['draft', 'archived', true],
    ['active', 'archived', true],
    ['active', 'active', false],
    ['archived', 'active', false],
    ['archived', 'archived', false],
  ])('%s to %s allowed: %s', (from, to, allowed) => {
    expect(allowedSourcesOf(to).includes(from)).toBe(allowed);
  });
});
