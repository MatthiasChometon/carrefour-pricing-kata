import { describe, expect, it } from 'vitest';
import { EMPTY_RULE_FORM } from './empty-rule-form';
import type { RuleFormValues } from './rule-form-values';
import { validateRuleForm, type RuleField, type RuleFieldError } from './rule-form.schema';

const VALID: RuleFormValues = {
  ...EMPTY_RULE_FORM,
  name: 'Winter coffee',
  kind: 'percentage',
  percentageOff: '10',
  targetType: 'product',
  productId: '42',
  validFrom: '2026-12-01T00:00',
};

const errorsOf = (values: Partial<RuleFormValues>): Partial<Record<RuleField, RuleFieldError>> => {
  const result = validateRuleForm({ ...VALID, ...values });
  return result.success ? {} : result.errors;
};

describe('validateRuleForm', () => {
  it('turns a valid form into API units', () => {
    const result = validateRuleForm({
      ...VALID,
      description: '  ',
      kind: 'fixed_amount',
      amountOff: '1,50',
      targetType: 'category',
      categoryId: '7',
      segmentCode: 'loyalty',
      validUntil: '2027-01-01T00:00',
      priority: '50',
      stackable: true,
      windows: [{ isoWeekday: '6', startsAt: '17:00', endsAt: '19:00' }],
    });

    expect(result).toEqual({
      success: true,
      data: {
        name: 'Winter coffee',
        description: null,
        discount: { kind: 'fixed_amount', amountOffCents: 150 },
        target: { categoryId: 7 },
        segmentCode: 'loyalty',
        validFrom: new Date('2026-11-30T23:00:00Z'),
        validUntil: new Date('2026-12-31T23:00:00Z'),
        priority: 50,
        stackable: true,
        timeWindows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
      },
    });
  });

  it('reads a buy X get Y discount', () => {
    const result = validateRuleForm({
      ...VALID,
      kind: 'buy_x_get_y',
      buyQuantity: '2',
      getQuantity: '1',
    });

    expect(result.success && result.data.discount).toEqual({
      kind: 'buy_x_get_y',
      buyQuantity: 2,
      getQuantity: 1,
    });
  });

  // Mirrors back/pricing-rule/domain: same limits, same violation per case.
  it.each<[string, Partial<RuleFormValues>, RuleField, RuleFieldError]>([
    ['a blank name', { name: '   ' }, 'name', 'nameBlank'],
    ['a name of 121 characters', { name: 'a'.repeat(121) }, 'name', 'nameTooLong'],
    [
      'a description of 1001 characters',
      { description: 'd'.repeat(1001) },
      'description',
      'descriptionTooLong',
    ],
    ['a percentage of 0', { percentageOff: '0' }, 'percentageOff', 'percentageOutOfRange'],
    [
      'a percentage above 100',
      { percentageOff: '100.01' },
      'percentageOff',
      'percentageOutOfRange',
    ],
    [
      'a percentage with 3 decimals',
      { percentageOff: '12.345' },
      'percentageOff',
      'percentageTooPrecise',
    ],
    [
      'a percentage that is not a number',
      { percentageOff: 'ten' },
      'percentageOff',
      'percentageInvalid',
    ],
    ['an amount of 0', { kind: 'fixed_amount', amountOff: '0' }, 'amountOff', 'amountNotPositive'],
    [
      'an amount with 3 decimals',
      { kind: 'fixed_amount', amountOff: '1.234' },
      'amountOff',
      'amountInvalid',
    ],
    ['a negative amount', { kind: 'fixed_amount', amountOff: '-1' }, 'amountOff', 'amountInvalid'],
    [
      'a bought quantity of 0',
      { kind: 'buy_x_get_y', buyQuantity: '0', getQuantity: '1' },
      'buyQuantity',
      'quantityBelowOne',
    ],
    [
      'a decimal offered quantity',
      { kind: 'buy_x_get_y', buyQuantity: '2', getQuantity: '1.5' },
      'getQuantity',
      'quantityBelowOne',
    ],
    ['no product', { productId: '' }, 'productId', 'productRequired'],
    ['no category', { targetType: 'category', categoryId: '' }, 'categoryId', 'categoryRequired'],
    [
      'a category beyond smallint',
      { targetType: 'category', categoryId: '32768' },
      'categoryId',
      'categoryRequired',
    ],
    ['no start', { validFrom: '' }, 'validFrom', 'validFromInvalid'],
    [
      'an end that does not exist',
      { validUntil: '2026-02-31T10:00' },
      'validUntil',
      'validUntilInvalid',
    ],
    [
      'an end equal to the start',
      { validUntil: '2026-12-01T00:00' },
      'validUntil',
      'periodReversed',
    ],
    ['an end before the start', { validUntil: '2026-11-30T00:00' }, 'validUntil', 'periodReversed'],
    ['a priority of 1001', { priority: '1001' }, 'priority', 'priorityOutOfRange'],
    ['a negative priority', { priority: '-1' }, 'priority', 'priorityOutOfRange'],
    ['a decimal priority', { priority: '1.5' }, 'priority', 'priorityOutOfRange'],
    [
      'a weekday 8',
      { windows: [{ isoWeekday: '8', startsAt: '10:00', endsAt: '11:00' }] },
      'windows',
      'windowWeekdayInvalid',
    ],
    [
      'a time 24:30',
      { windows: [{ isoWeekday: '1', startsAt: '10:00', endsAt: '24:30' }] },
      'windows',
      'windowTimeInvalid',
    ],
    [
      'a reversed window',
      { windows: [{ isoWeekday: '1', startsAt: '11:00', endsAt: '10:00' }] },
      'windows',
      'windowReversed',
    ],
    [
      'an empty window',
      { windows: [{ isoWeekday: '1', startsAt: '10:00', endsAt: '10:00' }] },
      'windows',
      'windowReversed',
    ],
    [
      'overlapping windows of one weekday',
      {
        windows: [
          { isoWeekday: '2', startsAt: '12:00', endsAt: '14:00' },
          { isoWeekday: '2', startsAt: '09:00', endsAt: '12:30' },
        ],
      },
      'windows',
      'windowsOverlap',
    ],
    [
      '51 windows',
      {
        windows: Array.from({ length: 51 }, () => ({
          isoWeekday: '1',
          startsAt: '10:00',
          endsAt: '11:00',
        })),
      },
      'windows',
      'tooManyWindows',
    ],
  ])('refuses %s', (_case, values, field, error) => {
    expect(errorsOf(values)[field]).toBe(error);
  });

  it.each<[string, Partial<RuleFormValues>]>([
    ['a percentage of exactly 100', { percentageOff: '100' }],
    ['a percentage with 2 decimals and a comma', { percentageOff: '12,35' }],
    ['a percentage whose float times 100 is not whole', { percentageOff: '0.29' }],
    ['a name of 120 characters', { name: 'a'.repeat(120) }],
    ['a name of 120 emoji, counted as characters', { name: '🍫'.repeat(120) }],
    ['a priority of 1000', { priority: '1000' }],
    [
      'a window ending at 24:00',
      { windows: [{ isoWeekday: '7', startsAt: '22:00', endsAt: '24:00' }] },
    ],
    [
      'windows that touch without overlapping',
      {
        windows: [
          { isoWeekday: '3', startsAt: '10:00', endsAt: '12:00' },
          { isoWeekday: '3', startsAt: '12:00', endsAt: '14:00' },
        ],
      },
    ],
    [
      'the same slot on two weekdays',
      {
        windows: [
          { isoWeekday: '3', startsAt: '10:00', endsAt: '12:00' },
          { isoWeekday: '4', startsAt: '10:00', endsAt: '12:00' },
        ],
      },
    ],
  ])('accepts %s', (_case, values) => {
    expect(validateRuleForm({ ...VALID, ...values }).success).toBe(true);
  });

  it('reports every wrong field at once', () => {
    expect(errorsOf({ name: '', percentageOff: '', productId: '', priority: 'x' })).toEqual({
      name: 'nameBlank',
      percentageOff: 'percentageInvalid',
      productId: 'productRequired',
      priority: 'priorityOutOfRange',
    });
  });

  it('only checks the discount field of the chosen kind', () => {
    expect(errorsOf({ kind: 'fixed_amount', percentageOff: 'nonsense', amountOff: '2' })).toEqual(
      {},
    );
  });
});
