import { describe, expect, it } from 'vitest';
import { buildDefinitionInput, buildPricingRule } from '../../testing/pricing-rule.builder.ts';
import { TEST_NOW } from '../../testing/test-clock.ts';
import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import { InvalidPricingRuleError } from './invalid-pricing-rule.error.ts';
import type { PricingRuleDefinitionInput } from './pricing-rule-definition.type.ts';
import { PricingRuleFrozenError } from '../editing/pricing-rule-frozen.error.ts';
import type { PricingRulePatch } from '../editing/pricing-rule-patch.type.ts';
import type { PricingRuleViolation } from './pricing-rule-violation.constants.ts';
import { definePricingRule, patchPricingRule } from './pricing-rule.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';
import type { TimeWindow } from '../scope/time-window.type.ts';

const violationOf = (input: PricingRuleDefinitionInput): PricingRuleViolation | undefined => {
  try {
    definePricingRule(input);
    return undefined;
  } catch (error) {
    if (error instanceof InvalidPricingRuleError) {
      return error.code;
    }
    throw error;
  }
};

const slot = (isoWeekday: number, startsAt: string, endsAt: string): TimeWindow => ({
  isoWeekday,
  startsAt,
  endsAt,
});

describe('definePricingRule', () => {
  it('keeps a valid definition, trimming the texts and resolving the target', () => {
    const definition = definePricingRule(
      buildDefinitionInput({ name: '  Coffee -10 %  ', description: '  Loyalty week ' }),
    );

    expect(definition).toMatchObject({
      name: 'Coffee -10 %',
      description: 'Loyalty week',
      target: { type: 'product', productId: 1 },
    });
  });

  it('treats a blank description as no description', () => {
    const definition = definePricingRule(buildDefinitionInput({ description: '   ' }));

    expect(definition.description).toBeUndefined();
  });

  it('sorts the time windows by weekday then start', () => {
    const definition = definePricingRule(
      buildDefinitionInput({
        windows: [slot(6, '17:00', '19:00'), slot(1, '17:00', '19:00'), slot(1, '08:00', '10:00')],
      }),
    );

    expect(definition.windows).toEqual([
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

describe('patchPricingRule', () => {
  it('changes the given fields and keeps the others', () => {
    const rule = buildPricingRule({ segmentCode: 'loyalty', priority: 10 });

    const definition = patchPricingRule(
      rule,
      { version: 1, name: 'Coffee -15 %', priority: 50 },
      TEST_NOW,
    );

    expect(definition).toMatchObject({
      name: 'Coffee -15 %',
      priority: 50,
      segmentCode: 'loyalty',
    });
  });

  it('clears a nullable field given as undefined', () => {
    const rule = buildPricingRule({ segmentCode: 'loyalty', validUntil: new Date('2026-12-01') });

    const definition = patchPricingRule(
      rule,
      {
        version: 1,
        segmentCode: undefined,
        validUntil: undefined,
      },
      TEST_NOW,
    );

    expect(definition.segmentCode).toBeUndefined();
    expect(definition.validUntil).toBeUndefined();
  });

  it('replaces the discount and the target as a whole', () => {
    const rule = buildPricingRule();

    const definition = patchPricingRule(
      rule,
      {
        version: 1,
        discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 },
        target: { productId: undefined, categoryId: 4 },
      },
      TEST_NOW,
    );

    expect(definition.discount).toEqual({ kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 });
    expect(definition.target).toEqual({ type: 'category', categoryId: 4 });
  });

  it('checks the merged definition like a new one', () => {
    const rule = buildPricingRule({ validFrom: new Date('2026-10-01T00:00:00Z') });

    const patch = (): unknown =>
      patchPricingRule(
        rule,
        { version: 1, validUntil: new Date('2026-09-01T00:00:00Z') },
        TEST_NOW,
      );

    expect(patch).toThrow(new InvalidPricingRuleError('period_reversed'));
  });

  it('lets an active rule change its name, description, priority and end of validity', () => {
    const rule = buildPricingRule({ status: 'active', version: 3 });

    const definition = patchPricingRule(
      rule,
      {
        version: 3,
        name: 'Coffee -10 % (extended)',
        description: 'Until Christmas',
        priority: 70,
        validUntil: new Date('2026-12-25T23:00:00Z'),
      },
      TEST_NOW,
    );

    expect(definition).toMatchObject({
      name: 'Coffee -10 % (extended)',
      description: 'Until Christmas',
      priority: 70,
      validUntil: new Date('2026-12-25T23:00:00Z'),
    });
  });

  it.each<[string, Omit<PricingRulePatch, 'version'>]>([
    ['discount', { discount: { kind: 'percentage', percentageOff: 20 } }],
    ['target', { target: { productId: undefined, categoryId: 4 } }],
    ['segmentCode', { segmentCode: 'loyalty' }],
    ['validFrom', { validFrom: new Date('2026-10-02T00:00:00Z') }],
    ['windows', { windows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }] }],
    ['stackable', { stackable: true }],
  ])('freezes the %s of an active rule', (field, changes) => {
    const rule = buildPricingRule({ status: 'active', version: 3 });

    const patch = (): unknown => patchPricingRule(rule, { version: 3, ...changes }, TEST_NOW);

    expect(patch).toThrow(PricingRuleFrozenError);
    expect(patch).toThrow(field);
  });

  it('accepts an active rule echoed whole, already past its end, with only its name changed', () => {
    const rule = buildPricingRule({
      status: 'active',
      version: 3,
      validUntil: new Date('2026-10-15T09:00:00Z'),
      windows: [
        { isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' },
        { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' },
      ],
    });

    const definition = patchPricingRule(
      rule,
      {
        version: 3,
        name: 'Coffee -10 % (renamed)',
        description: undefined,
        discount: { kind: 'percentage', percentageOff: 10 },
        target: { productId: 1, categoryId: undefined },
        segmentCode: undefined,
        validFrom: new Date('2026-09-30T22:00:00Z'),
        validUntil: new Date('2026-10-15T09:00:00Z'),
        priority: 10,
        stackable: false,
        windows: [
          { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' },
          { isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' },
        ],
      },
      TEST_NOW,
    );

    expect(definition.name).toBe('Coffee -10 % (renamed)');
  });

  it.each<[string, Omit<PricingRulePatch, 'version'>]>([
    ['discount value', { discount: { kind: 'percentage', percentageOff: 11 } }],
    ['discount kind', { discount: { kind: 'fixed_amount', amountOffCents: 10 } }],
    ['target', { target: { productId: 2, categoryId: undefined } }],
    ['validFrom', { validFrom: new Date('2026-09-30T22:00:01Z') }],
    ['windows', { windows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:30' }] }],
  ])('still freezes a %s that really differs from the stored one', (_case, changes) => {
    const rule = buildPricingRule({
      status: 'active',
      version: 3,
      windows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' }],
    });

    expect(() => patchPricingRule(rule, { version: 3, ...changes }, TEST_NOW)).toThrow(
      PricingRuleFrozenError,
    );
  });

  it('refuses to end an active rule in the past', () => {
    const rule = buildPricingRule({ status: 'active', version: 3 });

    const patch = (): unknown =>
      patchPricingRule(
        rule,
        { version: 3, validUntil: new Date('2026-10-15T09:00:00Z') },
        TEST_NOW,
      );

    expect(patch).toThrow(new InvalidPricingRuleError('validity_end_past'));
  });

  it('lets a draft change everything, even end in the past', () => {
    const rule = buildPricingRule();

    const definition = patchPricingRule(
      rule,
      {
        version: 1,
        stackable: true,
        windows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }],
        validUntil: new Date('2026-10-02T00:00:00Z'),
      },
      TEST_NOW,
    );

    expect(definition).toMatchObject({
      stackable: true,
      validUntil: new Date('2026-10-02T00:00:00Z'),
    });
  });

  it('refuses to change an archived rule', () => {
    const rule = buildPricingRule({ status: 'archived', version: 2 });

    expect(() => patchPricingRule(rule, { version: 2, name: 'Revived' }, TEST_NOW)).toThrow(
      ArchivedRuleImmutableError,
    );
  });

  it('refuses a patch based on another version', () => {
    const rule = buildPricingRule({ version: 4 });

    expect(() => patchPricingRule(rule, { version: 3, name: 'Late' }, TEST_NOW)).toThrow(
      StaleVersionError,
    );
  });
});
