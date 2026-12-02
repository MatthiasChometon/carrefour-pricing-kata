import { describe, expect, it } from 'vitest';
import type { RuleInput } from '../values/rule-form.schema';
import { toCreateRuleBody, toUpdateRuleBody } from './rule-request';

const INPUT: RuleInput = {
  name: 'Coffee -1,50 €',
  description: null,
  discount: { kind: 'fixed_amount', amountOffCents: 150 },
  target: { categoryId: 3 },
  segmentCode: 'loyalty',
  validFrom: new Date('2026-11-30T23:00:00Z'),
  validUntil: null,
  priority: 20,
  stackable: true,
  timeWindows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
};

describe('rule requests', () => {
  it('sends a new rule whole, in cents and ISO instants, with one target', () => {
    expect(toCreateRuleBody(INPUT)).toEqual({
      name: 'Coffee -1,50 €',
      description: null,
      kind: 'fixed_amount',
      amountOffCents: 150,
      productId: null,
      categoryId: 3,
      segmentCode: 'loyalty',
      validFrom: '2026-11-30T23:00:00.000Z',
      validUntil: null,
      priority: 20,
      stackable: true,
      timeWindows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
    });
  });

  it('rewrites a draft whole, at the version read', () => {
    expect(toUpdateRuleBody(INPUT, { version: 4, status: 'draft' })).toEqual({
      version: 4,
      ...toCreateRuleBody(INPUT),
    });
  });

  it('only sends the fields an active rule may change', () => {
    const validUntil = new Date('2027-01-01T00:00:00Z');

    expect(toUpdateRuleBody({ ...INPUT, validUntil }, { version: 9, status: 'active' })).toEqual({
      version: 9,
      name: 'Coffee -1,50 €',
      description: null,
      priority: 20,
      validUntil: '2027-01-01T00:00:00.000Z',
    });
  });
});
