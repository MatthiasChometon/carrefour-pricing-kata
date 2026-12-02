import { describe, expect, it } from 'vitest';
import { buildDefinitionInput } from '../../../testing/pricing-rule.builder.ts';
import type { TimeWindowValue } from '../../scope/time-window-value.type.ts';
import { InvalidPricingRuleError } from '../violations/invalid-pricing-rule.error.ts';
import type { PricingRuleViolation } from '../violations/pricing-rule-violation.constants.ts';
import { PricingRuleDefinition } from './pricing-rule-definition.ts';
import type { PricingRuleDefinitionInput } from './pricing-rule-definition-input.type.ts';

const violationOf = (input: PricingRuleDefinitionInput): PricingRuleViolation | undefined => {
  try {
    PricingRuleDefinition.of(input);
    return undefined;
  } catch (error) {
    if (error instanceof InvalidPricingRuleError) {
      return error.code;
    }
    throw error;
  }
};

const slot = (isoWeekday: number, startsAt: string, endsAt: string): TimeWindowValue => ({
  isoWeekday,
  startsAt,
  endsAt,
});

describe('PricingRuleDefinition.of', () => {
  it('keeps a valid definition, trimming the texts and resolving the target', () => {
    const definition = PricingRuleDefinition.of(
      buildDefinitionInput({ name: '  Coffee -10 %  ', description: '  Loyalty week ' }),
    );

    expect(definition.name.value).toBe('Coffee -10 %');
    expect(definition.description.value).toBe('Loyalty week');
    expect(definition.target.toValue()).toEqual({ type: 'product', productId: 1 });
  });

  it('treats a blank description as no description', () => {
    const definition = PricingRuleDefinition.of(buildDefinitionInput({ description: '   ' }));

    expect(definition.description.value).toBeUndefined();
  });

  it('sorts the time windows by weekday then start', () => {
    const definition = PricingRuleDefinition.of(
      buildDefinitionInput({
        windows: [slot(6, '17:00', '19:00'), slot(1, '17:00', '19:00'), slot(1, '08:00', '10:00')],
      }),
    );

    expect(definition.schedule.toValue()).toEqual([
      slot(1, '08:00', '10:00'),
      slot(1, '17:00', '19:00'),
      slot(6, '17:00', '19:00'),
    ]);
  });

  it.each<[string, Partial<PricingRuleDefinitionInput>]>([
    ['a 100 % discount', { discount: { kind: 'percentage', percentageOff: 100 } }],
    ['a 0.01 % discount', { discount: { kind: 'percentage', percentageOff: 0.01 } }],
    ['a percentage with 2 decimals', { discount: { kind: 'percentage', percentageOff: 0.29 } }],
    ['a 1 cent discount', { discount: { kind: 'fixed_amount', amountOffCents: 1 } }],
    ['a buy 1 get 1', { discount: { kind: 'buy_x_get_y', buyQuantity: 1, getQuantity: 1 } }],
    ['a category target', { target: { productId: undefined, categoryId: 3 } }],
    ['an open-ended period', { validUntil: undefined }],
    ['the lowest priority', { priority: 0 }],
    ['the highest priority', { priority: 1000 }],
    ['a whole day window', { windows: [slot(7, '00:00', '24:00')] }],
    ['back-to-back windows', { windows: [slot(5, '17:00', '19:00'), slot(5, '19:00', '21:00')] }],
    ['one slot on two days', { windows: [slot(1, '17:00', '19:00'), slot(2, '17:00', '19:00')] }],
    ['a 120 character name', { name: 'é'.repeat(120) }],
  ])('accepts %s', (_case, overrides) => {
    expect(violationOf(buildDefinitionInput(overrides))).toBeUndefined();
  });

  it.each<[string, Partial<PricingRuleDefinitionInput>, PricingRuleViolation]>([
    ['a blank name', { name: '  ' }, 'name_blank'],
    ['a 121 character name', { name: 'é'.repeat(121) }, 'name_too_long'],
    ['a 1001 character description', { description: 'x'.repeat(1001) }, 'description_too_long'],
    [
      'a 0 % discount',
      { discount: { kind: 'percentage', percentageOff: 0 } },
      'percentage_out_of_range',
    ],
    [
      'a negative percentage',
      { discount: { kind: 'percentage', percentageOff: -5 } },
      'percentage_out_of_range',
    ],
    [
      'a 100.01 % discount',
      { discount: { kind: 'percentage', percentageOff: 100.01 } },
      'percentage_out_of_range',
    ],
    [
      'a percentage with 3 decimals',
      { discount: { kind: 'percentage', percentageOff: 12.345 } },
      'percentage_too_precise',
    ],
    [
      'a 0 cent discount',
      { discount: { kind: 'fixed_amount', amountOffCents: 0 } },
      'amount_not_positive',
    ],
    [
      'a fraction of a cent',
      { discount: { kind: 'fixed_amount', amountOffCents: 1.5 } },
      'amount_not_positive',
    ],
    [
      'buy 0',
      { discount: { kind: 'buy_x_get_y', buyQuantity: 0, getQuantity: 1 } },
      'quantity_below_one',
    ],
    [
      'get 0',
      { discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 0 } },
      'quantity_below_one',
    ],
    [
      'a fractional quantity',
      { discount: { kind: 'buy_x_get_y', buyQuantity: 1.5, getQuantity: 1 } },
      'quantity_below_one',
    ],
    ['a product and a category', { target: { productId: 1, categoryId: 3 } }, 'single_target'],
    ['no target', { target: { productId: undefined, categoryId: undefined } }, 'single_target'],
    [
      'an end before the start',
      { validFrom: new Date('2026-10-02T00:00:00Z'), validUntil: new Date('2026-10-01T00:00:00Z') },
      'period_reversed',
    ],
    [
      'an empty period',
      { validFrom: new Date('2026-10-01T00:00:00Z'), validUntil: new Date('2026-10-01T00:00:00Z') },
      'period_reversed',
    ],
    ['a negative priority', { priority: -1 }, 'priority_out_of_range'],
    ['a priority above 1000', { priority: 1001 }, 'priority_out_of_range'],
    ['a fractional priority', { priority: 1.5 }, 'priority_out_of_range'],
    ['weekday 0', { windows: [slot(0, '10:00', '11:00')] }, 'window_weekday_invalid'],
    ['weekday 8', { windows: [slot(8, '10:00', '11:00')] }, 'window_weekday_invalid'],
    ['a malformed time', { windows: [slot(1, '9:00', '11:00')] }, 'window_time_invalid'],
    ['a time past midnight', { windows: [slot(1, '23:00', '24:30')] }, 'window_time_invalid'],
    ['a window ending when it starts', { windows: [slot(1, '10:00', '10:00')] }, 'window_reversed'],
    ['a window crossing midnight', { windows: [slot(1, '22:00', '02:00')] }, 'window_reversed'],
    [
      'overlapping windows',
      { windows: [slot(3, '17:00', '19:00'), slot(3, '18:30', '20:00')] },
      'windows_overlap',
    ],
    [
      'a window inside another',
      { windows: [slot(3, '08:00', '20:00'), slot(3, '12:00', '13:00')] },
      'windows_overlap',
    ],
    [
      'the same window twice',
      { windows: [slot(3, '08:00', '09:00'), slot(3, '08:00', '09:00')] },
      'windows_overlap',
    ],
  ])('rejects %s', (_case, overrides, violation) => {
    expect(violationOf(buildDefinitionInput(overrides))).toBe(violation);
  });
});

describe('PricingRuleDefinition.of, with several broken rules', () => {
  it.each([
    [
      'validity first',
      {
        validUntil: new Date('2026-09-01T00:00:00Z'),
        priority: 5000,
        name: ' ',
      },
      'period_reversed',
    ],
    ['then priority', { priority: 5000, name: ' ' }, 'priority_out_of_range'],
    [
      'then the name, before the discount',
      { name: ' ', discount: { kind: 'percentage', percentageOff: 0 } },
      'name_blank',
    ],
    [
      'then the discount, before the target',
      {
        discount: { kind: 'percentage', percentageOff: 0 },
        target: { productId: 1, categoryId: 2 },
      },
      'percentage_out_of_range',
    ],
  ] as const)('reports the first one, %s', (_case, overrides, code) => {
    expect(() => PricingRuleDefinition.of(buildDefinitionInput(overrides))).toThrow(
      new InvalidPricingRuleError(code),
    );
  });
});
