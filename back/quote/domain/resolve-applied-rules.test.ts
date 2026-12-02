import { describe, expect, it } from 'vitest';
import { buildCandidate, buyXGetY, fixedAmount, percentage } from '../testing/candidate.builder.ts';
import type { CandidateRule } from './candidate-rule.type.ts';
import type { QuoteDiscount } from './quote-discount.type.ts';
import { resolveAppliedRules } from './resolve-applied-rules.ts';

/** Four units at 2.50 €: a 10.00 € line. */
const LINE = { unitPriceCents: 250, quantity: 4 };

const rule = (
  id: number,
  priority: number,
  stackable: boolean,
  discount: QuoteDiscount,
): CandidateRule => buildCandidate({ id, priority, stackable, discount });

type Case = {
  case: string;
  candidates: CandidateRule[];
  applied: { id: number; discountCents: number }[];
};

const cases: Case[] = [
  { case: 'no candidate: nothing applies', candidates: [], applied: [] },
  {
    case: 'the highest priority wins, even with a smaller discount',
    candidates: [rule(1, 100, false, percentage(5000)), rule(2, 200, false, percentage(1000))],
    applied: [{ id: 2, discountCents: 100 }],
  },
  {
    case: 'same priority: the biggest discount for this line wins',
    candidates: [rule(1, 100, false, percentage(1000)), rule(2, 100, false, fixedAmount(30))],
    applied: [{ id: 2, discountCents: 120 }],
  },
  {
    case: 'same priority and discount: the lowest id wins',
    candidates: [rule(7, 100, false, percentage(1000)), rule(3, 100, false, fixedAmount(25))],
    applied: [{ id: 3, discountCents: 100 }],
  },
  {
    case: 'a non-stackable leader applies alone, stackable rules included',
    candidates: [rule(1, 300, false, percentage(2000)), rule(2, 200, true, percentage(1000))],
    applied: [{ id: 1, discountCents: 200 }],
  },
  {
    case: 'a stackable leader chains the stackable rules, each on what is left',
    candidates: [rule(1, 200, true, percentage(1000)), rule(2, 100, true, percentage(1000))],
    applied: [
      { id: 1, discountCents: 100 },
      { id: 2, discountCents: 90 },
    ],
  },
  {
    case: 'a stackable leader ignores the non-stackable rules, even ranked before others',
    candidates: [
      rule(1, 300, true, percentage(1000)),
      rule(2, 200, false, percentage(5000)),
      rule(3, 100, true, fixedAmount(30)),
    ],
    applied: [
      { id: 1, discountCents: 100 },
      { id: 3, discountCents: 120 },
    ],
  },
  {
    case: 'the chain follows the ranking: biggest discount first at equal priority',
    candidates: [rule(1, 100, true, percentage(1000)), rule(2, 100, true, fixedAmount(30))],
    applied: [
      { id: 2, discountCents: 120 },
      { id: 1, discountCents: 88 },
    ],
  },
  {
    case: 'the line never goes negative: nothing is taken once nothing is left',
    candidates: [rule(1, 200, true, fixedAmount(300)), rule(2, 100, true, percentage(1000))],
    applied: [{ id: 1, discountCents: 1000 }],
  },
  {
    case: 'a discount larger than what is left takes only what is left',
    candidates: [rule(1, 200, true, percentage(9000)), rule(2, 100, true, fixedAmount(50))],
    applied: [
      { id: 1, discountCents: 900 },
      { id: 2, discountCents: 100 },
    ],
  },
  {
    case: 'a rule that takes nothing off this line does not lead (buy 4 get 1 on 4 units)',
    candidates: [rule(1, 300, false, buyXGetY(4, 1)), rule(2, 100, true, percentage(1000))],
    applied: [{ id: 2, discountCents: 100 }],
  },
  {
    case: 'buy X get Y competes with the units it gives (buy 1 get 1: 5.00 €)',
    candidates: [rule(1, 100, false, buyXGetY(1, 1)), rule(2, 100, false, percentage(4000))],
    applied: [{ id: 1, discountCents: 500 }],
  },
];

describe('resolveAppliedRules', () => {
  it.each(cases)('$case', ({ candidates, applied }) => {
    const resolved = resolveAppliedRules(LINE, candidates);

    expect(resolved.map(({ id, discountCents }) => ({ id, discountCents }))).toEqual(applied);
  });

  it('reports each applied rule with its name and kind', () => {
    const candidate = buildCandidate({ id: 4, name: 'Coffee -0.30 €', discount: fixedAmount(30) });

    const resolved = resolveAppliedRules(LINE, [candidate]);

    expect(resolved).toEqual([
      { id: 4, name: 'Coffee -0.30 €', kind: 'fixed_amount', discountCents: 120 },
    ]);
  });
});
