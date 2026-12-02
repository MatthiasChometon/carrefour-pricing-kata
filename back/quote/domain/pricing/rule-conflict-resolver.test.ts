import { describe, expect, it } from 'vitest';
import {
  buildCandidate,
  buyXGetY,
  fixedAmount,
  percentage,
} from '../../testing/candidate.builder.ts';
import type { CandidateRule } from '../candidates/candidate-rule.type.ts';
import { BasketLine } from '../discount/basket-line.ts';
import type { QuoteDiscount } from '../discount/quote-discount.ts';
import { Money } from '../money/money.ts';
import { RuleConflictResolver } from './rule-conflict-resolver.ts';

/** Four units at 2.50 €: a 10.00 € line. */
const LINE = new BasketLine(Money.ofCents(250), 4);

const resolver = new RuleConflictResolver();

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
    case: 'a non-stackable rule of higher priority applies alone, over the stackable chain',
    candidates: [rule(1, 300, false, percentage(2000)), rule(2, 200, true, percentage(1000))],
    applied: [{ id: 1, discountCents: 200 }],
  },
  {
    case: 'the stackable chain applies each rule on what is left',
    candidates: [rule(1, 200, true, percentage(1000)), rule(2, 100, true, percentage(1000))],
    applied: [
      { id: 1, discountCents: 100 },
      { id: 2, discountCents: 90 },
    ],
  },
  {
    case: 'a chain led at a higher priority beats a bigger non-stackable rule, which is left out',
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
  {
    case: 'equal leader priority: a 10 % + 10 % chain (1.90 €) beats a 15 % non-stackable rule',
    candidates: [
      rule(1, 100, true, percentage(1000)),
      rule(2, 50, true, percentage(1000)),
      rule(3, 100, false, percentage(1500)),
    ],
    applied: [
      { id: 1, discountCents: 100 },
      { id: 2, discountCents: 90 },
    ],
  },
  {
    case: 'equal leader priority: a 25 % non-stackable rule beats a 10 % + 10 % chain',
    candidates: [
      rule(1, 100, true, percentage(1000)),
      rule(2, 50, true, percentage(1000)),
      rule(3, 100, false, percentage(2500)),
    ],
    applied: [{ id: 3, discountCents: 250 }],
  },
  {
    case: 'equal leader priority and total: the lowest leader id wins',
    candidates: [
      rule(1, 100, false, percentage(1900)),
      rule(2, 100, true, percentage(1000)),
      rule(3, 50, true, percentage(1000)),
    ],
    applied: [{ id: 1, discountCents: 190 }],
  },
  {
    case: 'priority is the override: a 1-cent stackable rule at 300 beats 50 % at 299',
    candidates: [rule(1, 300, true, percentage(10)), rule(2, 299, false, percentage(5000))],
    applied: [{ id: 1, discountCents: 1 }],
  },
  {
    case: 'among non-stackable rules of the same priority, the biggest one wins',
    candidates: [
      rule(1, 100, false, percentage(1000)),
      rule(2, 100, false, percentage(3000)),
      rule(3, 100, false, percentage(2000)),
    ],
    applied: [{ id: 2, discountCents: 300 }],
  },
];

describe('RuleConflictResolver', () => {
  it.each(cases)('$case', ({ candidates, applied }) => {
    const resolved = resolver.resolve(LINE, candidates);

    expect(resolved.map(({ id, discount }) => ({ id, discountCents: discount.cents }))).toEqual(
      applied,
    );
  });

  it('reports each applied rule with its name and kind', () => {
    const candidate = buildCandidate({ id: 4, name: 'Coffee -0.30 €', discount: fixedAmount(30) });

    const resolved = resolver.resolve(LINE, [candidate]);

    expect(resolved).toEqual([
      { id: 4, name: 'Coffee -0.30 €', kind: 'fixed_amount', discount: Money.ofCents(120) },
    ]);
  });
});
