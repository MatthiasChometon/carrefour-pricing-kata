import { describe, expect, it } from 'vitest';
import { buildPricingRule } from '../../testing/pricing-rule.builder.ts';
import { TEST_NOW } from '../../testing/test-clock.ts';
import type { PricingRuleSnapshot } from '../rule/pricing-rule-snapshot.type.ts';
import type { TimeWindowValue } from '../scope/time-window-value.type.ts';
import type { RuleReach } from './scene/rule-reach.type.ts';
import type { ShadowingReason } from './shadowing-reason.ts';
import { shadowingOf } from './shadowing-of.ts';

const TEA = 2;
const DRINKS = 10;
const BAKERY = 20;
/** The cheapest product the rules built here reach: 2.50 €. */
const CHEAPEST_PRICE_CENTS = 250;
const FRIDAY = 5;
const SATURDAY = 6;
const SUNDAY = 7;

type Rule = Partial<PricingRuleSnapshot> & { categoryId?: number; cheapestPriceCents?: number };

/** An active rule, 10 % off coffee at priority 10 for all of October 2026 (Paris), no window. */
const reach = (
  id: number,
  { categoryId = DRINKS, cheapestPriceCents = CHEAPEST_PRICE_CENTS, ...overrides }: Rule = {},
): RuleReach => ({
  rule: buildPricingRule({ id, name: `Rule ${String(id)}`, status: 'active', ...overrides }),
  categoryId,
  cheapestPriceCents,
});

const window = (isoWeekday: number, startsAt: string, endsAt: string): TimeWindowValue => ({
  isoWeekday,
  startsAt,
  endsAt,
});

/** One Paris day, midnight to midnight. */
const parisDay = (validFrom: string, validUntil: string): Rule => ({
  validFrom: new Date(validFrom),
  validUntil: new Date(validUntil),
});

type Expected = [id: number, reason: ShadowingReason, everywhere: boolean];

type Case = { case: string; subject: Rule; candidates: Rule[]; shadowedBy: Expected[] };

const cases: Case[] = [
  // Targets
  {
    case: 'a rule of higher priority on the same product shadows it everywhere',
    subject: {},
    candidates: [{ priority: 20 }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a rule of lower priority never beats it',
    subject: {},
    candidates: [{ priority: 5 }],
    shadowedBy: [],
  },
  {
    case: 'a rule of the same priority may, the amounts and ids deciding',
    subject: {},
    candidates: [{ priority: 10 }],
    shadowedBy: [[2, 'same_priority', false]],
  },
  {
    case: 'a rule on its category shadows a product rule everywhere',
    subject: {},
    candidates: [{ priority: 20, target: { type: 'category', categoryId: DRINKS } }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a rule on another product of the same category leaves it alone',
    subject: {},
    candidates: [{ priority: 20, target: { type: 'product', productId: TEA } }],
    shadowedBy: [],
  },
  {
    case: 'a rule on another category leaves it alone',
    subject: {},
    candidates: [
      { priority: 20, target: { type: 'category', categoryId: BAKERY }, categoryId: BAKERY },
    ],
    shadowedBy: [],
  },
  {
    case: 'a rule on one product shadows a category rule only on that product',
    subject: { target: { type: 'category', categoryId: DRINKS } },
    candidates: [{ priority: 20 }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  // Segments
  {
    case: 'a rule for every segment shadows a loyalty rule everywhere',
    subject: { segmentCode: 'loyalty' },
    candidates: [{ priority: 20 }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a loyalty rule shadows a rule for every segment only for loyalty customers',
    subject: {},
    candidates: [{ priority: 20, segmentCode: 'loyalty' }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a rule for another segment leaves it alone',
    subject: { segmentCode: 'loyalty' },
    candidates: [{ priority: 20, segmentCode: 'student' }],
    shadowedBy: [],
  },
  // Stacking
  {
    case: 'a stackable rule ranked first leaves a stackable subject something: no shadow',
    subject: { stackable: true },
    candidates: [{ priority: 20, stackable: true }],
    shadowedBy: [],
  },
  {
    case: 'a stackable 100 % ranked first leaves a stackable subject nothing, everywhere',
    subject: { stackable: true },
    candidates: [
      { priority: 20, stackable: true, discount: { kind: 'percentage', percentageOff: 100 } },
    ],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a stackable fixed amount of at least the price can leave a stackable subject nothing',
    subject: { stackable: true },
    candidates: [
      { priority: 20, stackable: true, discount: { kind: 'fixed_amount', amountOffCents: 300 } },
    ],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a non-stackable rule outranking the chain shadows a stackable subject everywhere',
    subject: { stackable: true },
    candidates: [{ priority: 20, discount: { kind: 'fixed_amount', amountOffCents: 50 } }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'not everywhere when a stackable rule may lead the chain at the same priority',
    subject: { stackable: true },
    candidates: [{ priority: 20 }, { priority: 20, stackable: true }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a stackable rule of higher priority leads a chain that beats a non-stackable subject',
    subject: {},
    candidates: [{ priority: 20, stackable: true }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a stackable 99 % that rounds to the whole of a 0.40 € line can leave the subject nothing',
    subject: { stackable: true, cheapestPriceCents: 40 },
    candidates: [
      {
        priority: 20,
        stackable: true,
        cheapestPriceCents: 40,
        discount: { kind: 'percentage', percentageOff: 99 },
      },
    ],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a stackable subject whose share of what a 90 % leaves of 0.40 € rounds to 0 is not applied',
    subject: { stackable: true, cheapestPriceCents: 40 },
    candidates: [
      {
        priority: 20,
        stackable: true,
        cheapestPriceCents: 40,
        discount: { kind: 'percentage', percentageOff: 90 },
      },
    ],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'one witness line only: a buy 1 get 1 that leaves a 5 % 0 cent of 2 units at 0.09 € is not listed',
    subject: {
      stackable: true,
      cheapestPriceCents: 9,
      discount: { kind: 'percentage', percentageOff: 5 },
    },
    candidates: [
      {
        priority: 20,
        stackable: true,
        cheapestPriceCents: 9,
        discount: { kind: 'buy_x_get_y', buyQuantity: 1, getQuantity: 1 },
      },
    ],
    shadowedBy: [],
  },
  {
    case: 'single rivals only: two stackable fixed amounts that take the line only together are not listed',
    subject: { stackable: true },
    candidates: [
      { priority: 20, stackable: true, discount: { kind: 'fixed_amount', amountOffCents: 150 } },
      { priority: 30, stackable: true, discount: { kind: 'fixed_amount', amountOffCents: 150 } },
    ],
    shadowedBy: [],
  },
  {
    case: 'a stackable subject ranked first on the same priority (it takes more) is applied',
    subject: { stackable: true, priority: 20, discount: { kind: 'percentage', percentageOff: 50 } },
    candidates: [
      { priority: 20, stackable: true, discount: { kind: 'fixed_amount', amountOffCents: 100 } },
    ],
    shadowedBy: [],
  },
  // Amounts
  {
    case: 'a percentage rounding to 0 cent off the cheapest product is not a contender everywhere',
    subject: {},
    candidates: [{ priority: 20, discount: { kind: 'percentage', percentageOff: 0.01 } }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a percentage taking half a cent off the cheapest product, rounded up, is one',
    subject: {},
    candidates: [{ priority: 20, discount: { kind: 'percentage', percentageOff: 0.2 } }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a buy X get Y takes nothing off a short line: not everywhere',
    subject: {},
    candidates: [
      { priority: 20, discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 } },
    ],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  // Status and validity
  {
    case: 'an archived subject applies to nothing: nothing shadows it',
    subject: { status: 'archived' },
    candidates: [{ priority: 20 }],
    shadowedBy: [],
  },
  {
    case: 'a subject whose validity has ended applies to nothing',
    subject: { validUntil: new Date('2026-10-15T10:00:00Z') },
    candidates: [{ priority: 20 }],
    shadowedBy: [],
  },
  {
    case: 'a draft subject is checked against the active rules, before its activation',
    subject: { status: 'draft' },
    candidates: [
      { priority: 20 },
      { priority: 30, status: 'draft' },
      { priority: 40, status: 'archived' },
    ],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a rule ending before the subject starts never meets it',
    subject: parisDay('2026-10-23T22:00:00Z', '2026-10-31T23:00:00Z'),
    candidates: [{ priority: 20, ...parisDay('2026-09-30T22:00:00Z', '2026-10-23T22:00:00Z') }],
    shadowedBy: [],
  },
  {
    case: 'a rule ending before the subject shadows it only until then',
    subject: {},
    candidates: [{ priority: 20, validUntil: new Date('2026-10-20T22:00:00Z') }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a rule starting later shadows it only from then',
    subject: {},
    candidates: [{ priority: 20, validFrom: new Date('2026-10-20T22:00:00Z') }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a rule that started before now covers a subject that started before now',
    subject: { validFrom: new Date('2026-10-10T22:00:00Z') },
    candidates: [{ priority: 20, validFrom: new Date('2026-10-12T22:00:00Z') }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  // Time windows
  {
    case: 'a rule without windows covers a happy hour',
    subject: { windows: [window(FRIDAY, '17:00', '19:00')] },
    candidates: [{ priority: 20 }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'a happy hour shadows an all-day rule only during it',
    subject: {},
    candidates: [{ priority: 20, windows: [window(FRIDAY, '17:00', '19:00')] }],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'windows on different weekdays never meet',
    subject: { windows: [window(FRIDAY, '17:00', '19:00')] },
    candidates: [{ priority: 20, windows: [window(SATURDAY, '17:00', '19:00')] }],
    shadowedBy: [],
  },
  {
    case: 'windows touching at midnight do not meet',
    subject: { windows: [window(FRIDAY, '22:00', '24:00')] },
    candidates: [{ priority: 20, windows: [window(SATURDAY, '00:00', '02:00')] }],
    shadowedBy: [],
  },
  {
    case: 'two adjacent windows cover one window across them',
    subject: { windows: [window(FRIDAY, '17:00', '19:00')] },
    candidates: [
      {
        priority: 20,
        windows: [window(FRIDAY, '16:00', '18:00'), window(FRIDAY, '18:00', '20:00')],
      },
    ],
    shadowedBy: [[2, 'higher_priority', true]],
  },
  {
    case: 'two windows with a gap between them do not cover a window across the gap',
    subject: { windows: [window(FRIDAY, '17:00', '19:00')] },
    candidates: [
      {
        priority: 20,
        windows: [window(FRIDAY, '16:00', '18:00'), window(FRIDAY, '18:30', '20:00')],
      },
    ],
    shadowedBy: [[2, 'higher_priority', false]],
  },
  {
    case: 'a one-day validity meets a window only on its own weekday',
    subject: parisDay('2026-10-15T22:00:00Z', '2026-10-16T22:00:00Z'),
    candidates: [{ priority: 20, windows: [window(SATURDAY, '10:00', '12:00')] }],
    shadowedBy: [],
  },
  {
    case: 'a window in the hour the spring change skips is never in force',
    subject: {
      ...parisDay('2027-03-27T23:00:00Z', '2027-03-28T22:00:00Z'),
      windows: [window(SUNDAY, '02:00', '03:00')],
    },
    candidates: [{ priority: 20, ...parisDay('2027-03-27T23:00:00Z', '2027-03-28T22:00:00Z') }],
    shadowedBy: [],
  },
  {
    case: 'exactly eight days whose only Sunday 02:00-03:00 is the skipped spring hour: no meeting',
    subject: {
      ...parisDay('2027-03-26T23:00:00Z', '2027-04-03T23:00:00Z'),
      windows: [window(SUNDAY, '02:00', '03:00')],
    },
    candidates: [{ priority: 20, ...parisDay('2027-03-26T23:00:00Z', '2027-04-03T23:00:00Z') }],
    shadowedBy: [],
  },
  {
    case: 'a window in the hour the autumn change repeats is in force',
    subject: {
      ...parisDay('2026-10-24T22:00:00Z', '2026-10-25T23:00:00Z'),
      windows: [window(SUNDAY, '02:00', '03:00')],
    },
    candidates: [{ priority: 20, ...parisDay('2026-10-24T22:00:00Z', '2026-10-25T23:00:00Z') }],
    shadowedBy: [[2, 'higher_priority', true]],
  },
];

describe('shadowingOf', () => {
  it.each(cases)('$case', ({ subject, candidates, shadowedBy }) => {
    // Arrange
    const rules = candidates.map((candidate, index) => reach(index + 2, candidate));

    // Act
    const shadowing = shadowingOf(reach(1, subject), rules, TEST_NOW);

    // Assert
    expect(
      shadowing.shadowedBy.map(({ id, reason, everywhere }) => [id, reason, everywhere]),
    ).toEqual(shadowedBy);
    expect(shadowing.fullyShadowed).toBe(shadowedBy.some(([, , everywhere]) => everywhere));
  });

  it('names each rule with its priority and whether it stacks', () => {
    // Act
    const { shadowedBy } = shadowingOf(
      reach(1),
      [reach(2, { name: 'Drinks -20 %', priority: 20, stackable: true })],
      TEST_NOW,
    );

    // Assert
    expect(shadowedBy).toEqual([
      {
        id: 2,
        name: 'Drinks -20 %',
        priority: 20,
        stackable: true,
        reason: 'higher_priority',
        everywhere: true,
      },
    ]);
  });

  it('lists the rules by priority, highest first, then by id', () => {
    // Arrange
    const rules = [
      reach(4, { priority: 20 }),
      reach(3, { priority: 30 }),
      reach(2, { priority: 20 }),
    ];

    // Act
    const { shadowedBy } = shadowingOf(reach(1), rules, TEST_NOW);

    // Assert
    expect(shadowedBy.map(({ id }) => id)).toEqual([3, 2, 4]);
  });
});
