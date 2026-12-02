import { describe, expect, it } from 'vitest';
import type { PricingRuleChange } from '../editing/pricing-rule-change.type.ts';
import { allowedSourcesOf, frozenChangesOf, type TargetStatus } from './pricing-rule-lifecycle.ts';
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

  it('lets a draft change every field', () => {
    expect(frozenChangesOf('draft', ['discount', 'target', 'windows', 'validFrom'])).toEqual([]);
  });

  it.each<PricingRuleChange>(['name', 'description', 'priority', 'validUntil'])(
    'lets an active rule change its %s',
    (change) => {
      expect(frozenChangesOf('active', [change])).toEqual([]);
    },
  );

  it('freezes what an active rule does', () => {
    const changes: PricingRuleChange[] = [
      'name',
      'discount',
      'target',
      'segmentCode',
      'validFrom',
      'windows',
      'stackable',
    ];

    expect(frozenChangesOf('active', changes)).toEqual(changes.slice(1));
  });
});
