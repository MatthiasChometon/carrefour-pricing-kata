import { describe, expect, it } from 'vitest';
import { PRICING_RULE_KINDS, PRICING_RULE_STATUSES } from '../../../pricing-rule/public.ts';
import { REPORTED_RULE_KINDS, REPORTED_RULE_STATUSES } from './reported-rule-vocabulary.ts';

describe('the vocabulary of the reported rules', () => {
  it('names every kind of pricing rule, and no other', () => {
    expect([...REPORTED_RULE_KINDS].sort()).toEqual([...PRICING_RULE_KINDS].sort());
  });

  it('names every status of pricing rule but draft', () => {
    expect([...REPORTED_RULE_STATUSES].sort()).toEqual(
      PRICING_RULE_STATUSES.filter((status) => status !== 'draft').sort(),
    );
  });
});
