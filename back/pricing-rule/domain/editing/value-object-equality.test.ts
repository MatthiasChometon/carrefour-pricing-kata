import { describe, expect, it } from 'vitest';
import { discountOf } from '../discount/discount-of.ts';
import { Priority } from '../ranking/priority.ts';
import { RuleDescription } from '../rule/definition/rule-description.ts';
import { RuleName } from '../rule/definition/rule-name.ts';
import { RuleTarget } from '../scope/rule-target.ts';
import { TimeWindow } from '../scope/time-window.ts';
import { ValidityPeriod } from '../scope/validity-period.ts';
import { WeeklySchedule } from '../scope/weekly-schedule.ts';

/** `changedFieldsOf` decides what a patch changed with these `equals`: each is checked here. */
type Equatable<T> = { equals: (other: T) => boolean };

type EqualityCase = {
  readonly name: string;
  readonly equalsSame: () => boolean;
  readonly equalsDifferent: () => boolean;
};

const caseOf = <T extends Equatable<T>>(
  name: string,
  build: () => T,
  same: () => T,
  different: () => T,
): EqualityCase => ({
  name,
  equalsSame: () => build().equals(same()),
  equalsDifferent: () => build().equals(different()),
});

const OCT_1 = new Date('2026-10-01T00:00:00Z');
const OCT_31 = new Date('2026-10-31T00:00:00Z');
const NOV_30 = new Date('2026-11-30T00:00:00Z');
const SATURDAY_EVENING = { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' };
const SUNDAY_MORNING = { isoWeekday: 7, startsAt: '09:00', endsAt: '12:00' };

const CASES: EqualityCase[] = [
  caseOf(
    'RuleName',
    () => RuleName.of('Coffee -10 %'),
    () => RuleName.of('  Coffee -10 %  '),
    () => RuleName.of('Coffee -20 %'),
  ),
  caseOf(
    'RuleDescription',
    () => RuleDescription.of(undefined),
    () => RuleDescription.of('   '),
    () => RuleDescription.of('Loyalty week'),
  ),
  caseOf(
    'Priority',
    () => Priority.of(10),
    () => Priority.of(10),
    () => Priority.of(11),
  ),
  caseOf(
    'PercentageDiscount',
    () => discountOf({ kind: 'percentage', percentageOff: 10 }),
    () => discountOf({ kind: 'percentage', percentageOff: 10.0 }),
    () => discountOf({ kind: 'percentage', percentageOff: 10.5 }),
  ),
  caseOf(
    'FixedAmountDiscount',
    () => discountOf({ kind: 'fixed_amount', amountOffCents: 150 }),
    () => discountOf({ kind: 'fixed_amount', amountOffCents: 150 }),
    () => discountOf({ kind: 'percentage', percentageOff: 15 }),
  ),
  caseOf(
    'BuyXGetYDiscount',
    () => discountOf({ kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 }),
    () => discountOf({ kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 }),
    () => discountOf({ kind: 'buy_x_get_y', buyQuantity: 3, getQuantity: 1 }),
  ),
  caseOf(
    'RuleTarget',
    () => RuleTarget.of({ productId: 1, categoryId: undefined }),
    () => RuleTarget.of({ productId: 1, categoryId: undefined }),
    () => RuleTarget.of({ productId: undefined, categoryId: 1 }),
  ),
  caseOf(
    'ValidityPeriod',
    () => ValidityPeriod.of(OCT_1, OCT_31),
    () => ValidityPeriod.of(new Date(OCT_1), new Date(OCT_31)),
    () => ValidityPeriod.of(OCT_1, undefined),
  ),
  caseOf(
    'TimeWindow',
    () => TimeWindow.of(SATURDAY_EVENING),
    () => TimeWindow.of({ ...SATURDAY_EVENING }),
    () => TimeWindow.of({ ...SATURDAY_EVENING, endsAt: '21:00' }),
  ),
  caseOf(
    'WeeklySchedule',
    () => WeeklySchedule.of([SATURDAY_EVENING, SUNDAY_MORNING]),
    () => WeeklySchedule.of([{ ...SATURDAY_EVENING }, { ...SUNDAY_MORNING }]),
    () => WeeklySchedule.of([SATURDAY_EVENING]),
  ),
];

describe('value object equality', () => {
  it.each(CASES)('$name equals another built from the same value', ({ equalsSame }) => {
    expect(equalsSame()).toBe(true);
  });

  it.each(CASES)('$name differs from one built from another value', ({ equalsDifferent }) => {
    expect(equalsDifferent()).toBe(false);
  });
});

describe('ValidityPeriod', () => {
  it('tells a change of start from a change of end', () => {
    const period = ValidityPeriod.of(OCT_1, OCT_31);
    const laterEnd = ValidityPeriod.of(OCT_1, NOV_30);

    expect([period.startsLike(laterEnd), period.endsLike(laterEnd)]).toEqual([true, false]);
  });
});
