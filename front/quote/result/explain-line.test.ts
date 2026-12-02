import { describe, expect, it } from 'vitest';
import { explainLine } from './explain-line';
import type { AppliedRule, QuoteLine } from '../quote.type';

const TEN_PERCENT: AppliedRule = { id: 1, name: '-10 %', kind: 'percentage', discountCents: 100 };
const THIRTY_CENTS: AppliedRule = {
  id: 2,
  name: '-0.30 €',
  kind: 'fixed_amount',
  discountCents: 120,
};

const line = (appliedRules: AppliedRule[], totalCents: number): QuoteLine => ({
  productId: 12,
  label: 'Yoghurt',
  quantity: 4,
  unitPriceCents: 250,
  baseTotalCents: 1000,
  discountCents: 1000 - totalCents,
  totalCents,
  appliedRules,
});

describe('explainLine', () => {
  it.each([
    ['no rule: the shelf price', line([], 1000), { kind: 'noRule' }],
    [
      'one rule: it won alone',
      line([TEN_PERCENT], 900),
      { kind: 'single', rule: TEN_PERCENT, free: false },
    ],
    [
      'several rules: a stackable chain, in the order applied',
      line([THIRTY_CENTS, TEN_PERCENT], 792),
      { kind: 'chain', rules: [THIRTY_CENTS, TEN_PERCENT], free: false },
    ],
    [
      'a rule that takes the whole line: free',
      line([{ ...THIRTY_CENTS, discountCents: 1000 }], 0),
      { kind: 'single', rule: { ...THIRTY_CENTS, discountCents: 1000 }, free: true },
    ],
  ])('%s', (_case, quoted, expected) => {
    expect(explainLine(quoted)).toEqual(expected);
  });
});
