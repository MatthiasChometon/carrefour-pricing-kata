import { describe, expect, it } from 'vitest';
import {
  buildDefinitionInput,
  buildPricingRule,
  buildSnapshot,
} from '../../testing/pricing-rule.builder.ts';
import { TEST_NOW } from '../../testing/test-clock.ts';
import { PricingRuleExpiredError } from '../status/pricing-rule-expired.error.ts';
import { PricingRuleFrozenError } from '../editing/pricing-rule-frozen.error.ts';
import type { PricingRulePatch } from '../editing/pricing-rule-patch.type.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';
import { PricingRuleNotDeletableError } from '../pricing-rule-not-deletable.error.ts';
import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import { InvalidStatusTransitionError } from '../status/invalid-status-transition.error.ts';
import { PricingRule } from './pricing-rule.ts';
import type { PricingRuleSnapshot } from './pricing-rule-snapshot.type.ts';
import { InvalidPricingRuleError } from './violations/invalid-pricing-rule.error.ts';

/** Applies the patch at TEST_NOW and returns what the repository would store. */
const patched = (rule: PricingRule, patch: PricingRulePatch): PricingRuleSnapshot => {
  rule.patch(patch, TEST_NOW);
  return rule.toSnapshot();
};

describe('PricingRule.create', () => {
  it('starts a draft at version 1, with the business defaults for what was left out', () => {
    const { priority, stackable, windows, ...input } = buildDefinitionInput();

    const rule = PricingRule.create(7, input, TEST_NOW);

    expect(rule.toSnapshot()).toMatchObject({
      id: 7,
      status: 'draft',
      version: 1,
      priority: 0,
      stackable: false,
      windows: [],
      createdAt: undefined,
      updatedAt: undefined,
    });
    expect([priority, stackable, windows]).toEqual([10, false, []]);
  });

  it('records that it was created, with its kind', () => {
    const rule = PricingRule.create(7, buildDefinitionInput(), TEST_NOW);

    const events = rule.pullEvents();

    expect(events).toEqual([
      { type: 'PricingRuleCreated', ruleId: 7, occurredAt: TEST_NOW, kind: 'percentage' },
    ]);
  });

  it('refuses a definition that breaks a rule, recording nothing', () => {
    const attempt = (): PricingRule =>
      PricingRule.create(7, buildDefinitionInput({ priority: 5000 }), TEST_NOW);

    expect(attempt).toThrow(new InvalidPricingRuleError('priority_out_of_range'));
  });
});

describe('PricingRule.reconstitute', () => {
  it('gives back the stored state unchanged through toSnapshot', () => {
    const stored = buildSnapshot({
      status: 'active',
      version: 4,
      activatedAt: new Date('2026-10-01T08:00:00Z'),
      discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 },
      target: { type: 'category', categoryId: 3 },
      windows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }],
    });

    const rule = PricingRule.reconstitute(stored);

    expect(rule.toSnapshot()).toEqual(stored);
    expect(rule.pullEvents()).toEqual([]);
  });
});

describe('PricingRule.patch', () => {
  it('changes the given fields and keeps the others', () => {
    const rule = buildPricingRule({ segmentCode: 'loyalty', priority: 10 });

    const snapshot = patched(rule, { version: 1, name: 'Coffee -15 %', priority: 50 });

    expect(snapshot).toMatchObject({
      name: 'Coffee -15 %',
      priority: 50,
      segmentCode: 'loyalty',
    });
  });

  it('clears a nullable field given as undefined', () => {
    const rule = buildPricingRule({ segmentCode: 'loyalty', validUntil: new Date('2026-12-01') });

    const snapshot = patched(rule, {
      version: 1,
      segmentCode: undefined,
      validUntil: undefined,
    });

    expect(snapshot.segmentCode).toBeUndefined();
    expect(snapshot.validUntil).toBeUndefined();
  });

  it('replaces the discount and the target as a whole', () => {
    const rule = buildPricingRule();

    const snapshot = patched(rule, {
      version: 1,
      discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 },
      target: { productId: undefined, categoryId: 4 },
    });

    expect(snapshot.discount).toEqual({ kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 });
    expect(snapshot.target).toEqual({ type: 'category', categoryId: 4 });
  });

  it('checks the merged snapshot like a new one', () => {
    const rule = buildPricingRule({ validFrom: new Date('2026-10-01T00:00:00Z') });

    const patch = (): unknown =>
      patched(rule, { version: 1, validUntil: new Date('2026-09-01T00:00:00Z') });

    expect(patch).toThrow(new InvalidPricingRuleError('period_reversed'));
  });

  it('lets an active rule change its name, description, priority and end of validity', () => {
    const rule = buildPricingRule({ status: 'active', version: 3 });

    const snapshot = patched(rule, {
      version: 3,
      name: 'Coffee -10 % (extended)',
      description: 'Until Christmas',
      priority: 70,
      validUntil: new Date('2026-12-25T23:00:00Z'),
    });

    expect(snapshot).toMatchObject({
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

    const patch = (): unknown => patched(rule, { version: 3, ...changes });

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

    const snapshot = patched(rule, {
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
    });

    expect(snapshot.name).toBe('Coffee -10 % (renamed)');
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

    expect(() => patched(rule, { version: 3, ...changes })).toThrow(PricingRuleFrozenError);
  });

  it.each([
    ['a percentage above 100 %', { discount: { kind: 'percentage', percentageOff: 150 } }],
    ['two targets', { target: { productId: 2, categoryId: 3 } }],
    [
      'overlapping windows',
      {
        windows: [
          { isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' },
          { isoWeekday: 1, startsAt: '09:00', endsAt: '11:00' },
        ],
      },
    ],
  ] as const)('refuses as frozen, before checking it, %s on an active rule', (_case, changes) => {
    const rule = buildPricingRule({ status: 'active', version: 3 });

    expect(() => patched(rule, { version: 3, ...changes })).toThrow(PricingRuleFrozenError);
  });

  it('refuses to end an active rule in the past', () => {
    const rule = buildPricingRule({ status: 'active', version: 3 });

    const patch = (): unknown =>
      patched(rule, { version: 3, validUntil: new Date('2026-10-15T09:00:00Z') });

    expect(patch).toThrow(new InvalidPricingRuleError('validity_end_past'));
  });

  it('lets a draft change everything, even end in the past', () => {
    const rule = buildPricingRule();

    const snapshot = patched(rule, {
      version: 1,
      stackable: true,
      windows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }],
      validUntil: new Date('2026-10-02T00:00:00Z'),
    });

    expect(snapshot).toMatchObject({
      stackable: true,
      validUntil: new Date('2026-10-02T00:00:00Z'),
    });
  });

  it('refuses to change an archived rule', () => {
    const rule = buildPricingRule({ status: 'archived', version: 2 });

    expect(() => patched(rule, { version: 2, name: 'Revived' })).toThrow(
      ArchivedRuleImmutableError,
    );
  });

  it('refuses a patch based on another version', () => {
    const rule = buildPricingRule({ version: 4 });

    expect(() => patched(rule, { version: 3, name: 'Late' })).toThrow(StaleVersionError);
  });
});

describe('PricingRule events on patch', () => {
  it('records the fields that really changed', () => {
    const rule = buildPricingRule({ id: 2 });

    rule.patch({ version: 1, name: 'Coffee -10 %', priority: 50, stackable: true }, TEST_NOW);

    expect(rule.pullEvents()).toEqual([
      {
        type: 'PricingRuleUpdated',
        ruleId: 2,
        occurredAt: TEST_NOW,
        changedFields: ['priority', 'stackable'],
      },
    ]);
  });

  it('hands each event out once', () => {
    const rule = buildPricingRule();
    rule.patch({ version: 1, priority: 50 }, TEST_NOW);
    rule.pullEvents();

    const again = rule.pullEvents();

    expect(again).toEqual([]);
  });
});

describe('PricingRule.activate', () => {
  it('turns a draft active and records it, leaving the instant to the store', () => {
    const rule = buildPricingRule({ id: 3 });

    rule.activate(1, TEST_NOW);

    expect(rule.toSnapshot()).toMatchObject({
      status: 'active',
      activatedAt: undefined,
      version: 1,
    });
    expect(rule.pullEvents()).toEqual([
      { type: 'PricingRuleActivated', ruleId: 3, occurredAt: TEST_NOW },
    ]);
  });

  it.each(['active', 'archived'] as const)('refuses to activate an %s rule', (status) => {
    const rule = buildPricingRule({ id: 3, status });

    expect(() => {
      rule.activate(1, TEST_NOW);
    }).toThrow(new InvalidStatusTransitionError(3, status, 'active'));
  });

  it('checks the lifecycle before the version', () => {
    const rule = buildPricingRule({ id: 3, status: 'archived', version: 5 });

    expect(() => {
      rule.activate(1, TEST_NOW);
    }).toThrow(InvalidStatusTransitionError);
  });

  it('refuses a version the client did not read', () => {
    const rule = buildPricingRule({ version: 3 });

    expect(() => {
      rule.activate(2, TEST_NOW);
    }).toThrow(StaleVersionError);
  });

  it('refuses to start a rule whose validity already ended', () => {
    const rule = buildPricingRule({ validUntil: new Date('2026-10-15T09:59:59Z') });

    expect(() => {
      rule.activate(1, TEST_NOW);
    }).toThrow(PricingRuleExpiredError);
    expect(rule.pullEvents()).toEqual([]);
  });
});

describe('PricingRule.archive', () => {
  it.each(['draft', 'active'] as const)('archives a %s rule and records it', (status) => {
    const rule = buildPricingRule({ id: 4, status });

    rule.archive(1, TEST_NOW);

    expect(rule.toSnapshot()).toMatchObject({ status: 'archived', archivedAt: undefined });
    expect(rule.pullEvents()).toEqual([
      { type: 'PricingRuleArchived', ruleId: 4, occurredAt: TEST_NOW },
    ]);
  });

  it('still archives a rule whose validity already ended', () => {
    const rule = buildPricingRule({ validUntil: new Date('2026-10-01T00:00:00Z') });

    rule.archive(1, TEST_NOW);

    expect(rule.status).toBe('archived');
  });

  it('never leaves archived', () => {
    const rule = buildPricingRule({ id: 4, status: 'archived' });

    expect(() => {
      rule.archive(1, TEST_NOW);
    }).toThrow(new InvalidStatusTransitionError(4, 'archived', 'archived'));
  });
});

describe('PricingRule.delete', () => {
  it('lets a draft go and records it', () => {
    const rule = buildPricingRule({ id: 5 });

    rule.delete(TEST_NOW);

    expect(rule.pullEvents()).toEqual([
      { type: 'PricingRuleDeleted', ruleId: 5, occurredAt: TEST_NOW },
    ]);
  });

  it.each(['active', 'archived'] as const)('refuses to delete an %s rule', (status) => {
    const rule = buildPricingRule({ status });

    expect(() => {
      rule.delete(TEST_NOW);
    }).toThrow(PricingRuleNotDeletableError);
  });
});
