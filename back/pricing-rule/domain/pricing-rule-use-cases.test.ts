import { describe, expect, it } from 'vitest';
import { InMemoryPricingRuleRepository } from '../testing/in-memory-pricing-rule-repository.ts';
import { buildDefinitionInput, buildPricingRule } from '../testing/pricing-rule.builder.ts';
import { testClock } from '../testing/test-clock.ts';
import { ArchivedRuleImmutableError } from './status/archived-rule-immutable.error.ts';
import { ChangePricingRuleStatus } from './status/change-pricing-rule-status.use-case.ts';
import { CreatePricingRule } from './create-pricing-rule.use-case.ts';
import { DeletePricingRule } from './delete-pricing-rule.use-case.ts';
import { GetPricingRule } from './get-pricing-rule.use-case.ts';
import { InvalidPricingRuleError } from './rule/invalid-pricing-rule.error.ts';
import { InvalidStatusTransitionError } from './status/invalid-status-transition.error.ts';
import { ListPricingRules } from './listing/list-pricing-rules.use-case.ts';
import { PricingRuleExpiredError } from './editing/pricing-rule-expired.error.ts';
import { PricingRuleNotDeletableError } from './pricing-rule-not-deletable.error.ts';
import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import { StaleVersionError } from './editing/stale-version.error.ts';
import { UpdatePricingRule } from './editing/update-pricing-rule.use-case.ts';

const MANAGER = '42';

describe('CreatePricingRule', () => {
  it('stores a valid rule as a draft at version 1, on behalf of the actor', async () => {
    const rules = new InMemoryPricingRuleRepository();

    const created = await new CreatePricingRule(rules).execute(buildDefinitionInput(), MANAGER);

    expect(created).toMatchObject({ id: 1, status: 'draft', version: 1, name: 'Coffee -10 %' });
    expect(rules.actors).toEqual([MANAGER]);
  });

  it('stores nothing when the definition breaks a rule', async () => {
    const rules = new InMemoryPricingRuleRepository();

    const attempt = new CreatePricingRule(rules).execute(
      buildDefinitionInput({ priority: 5000 }),
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(InvalidPricingRuleError);
    expect(rules.actors).toEqual([]);
  });
});

describe('GetPricingRule', () => {
  it('returns the rule', async () => {
    const rule = buildPricingRule({ id: 3 });

    const found = await new GetPricingRule(new InMemoryPricingRuleRepository([rule])).execute(3);

    expect(found).toEqual(rule);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = new GetPricingRule(new InMemoryPricingRuleRepository()).execute(3);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});

describe('ListPricingRules', () => {
  it('returns the requested page with the total count', async () => {
    const rules = new InMemoryPricingRuleRepository([
      buildPricingRule({ id: 1, priority: 5 }),
      buildPricingRule({ id: 2, priority: 50 }),
      buildPricingRule({ id: 3, priority: 5 }),
    ]);

    const page = await new ListPricingRules(rules).execute({
      sort: 'priority',
      order: 'desc',
      page: 2,
      pageSize: 2,
    });

    expect(page.items.map((rule) => rule.id)).toEqual([3]);
    expect(page.total).toBe(3);
  });
});

describe('UpdatePricingRule', () => {
  it('writes the patched definition at the next version', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1, version: 2 })]);

    const updated = await new UpdatePricingRule(rules, testClock).execute(
      1,
      { version: 2, priority: 99 },
      MANAGER,
    );

    expect(updated).toMatchObject({ priority: 99, version: 3 });
    expect(rules.actors).toEqual([MANAGER]);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = new UpdatePricingRule(new InMemoryPricingRuleRepository(), testClock).execute(
      1,
      { version: 1 },
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });

  it('fails when the client read an older version', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1, version: 2 })]);

    const attempt = new UpdatePricingRule(rules, testClock).execute(
      1,
      { version: 1, priority: 3 },
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(StaleVersionError);
  });

  it('fails as stale when someone else changes the rule between the read and the write', async () => {
    const rule = buildPricingRule({ id: 1, version: 1 });
    const rules = new InMemoryPricingRuleRepository([rule]);
    rules.overwriteBeforeNextWrite({ ...rule, version: 2 });

    const attempt = new UpdatePricingRule(rules, testClock).execute(
      1,
      { version: 1, priority: 3 },
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(StaleVersionError);
  });

  it('fails as immutable when someone archives the rule between the read and the write', async () => {
    const rule = buildPricingRule({ id: 1, version: 1 });
    const rules = new InMemoryPricingRuleRepository([rule]);
    rules.overwriteBeforeNextWrite({ ...rule, status: 'archived', version: 2 });

    const attempt = new UpdatePricingRule(rules, testClock).execute(
      1,
      { version: 1, priority: 3 },
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(ArchivedRuleImmutableError);
  });

  it('fails as missing when someone deletes the rule between the read and the write', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1 })]);
    rules.overwriteBeforeNextWrite({ deletedId: 1 });

    const attempt = new UpdatePricingRule(rules, testClock).execute(
      1,
      { version: 1, priority: 3 },
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});

describe('ChangePricingRuleStatus', () => {
  const changeStatus = (rules: InMemoryPricingRuleRepository): ChangePricingRuleStatus =>
    new ChangePricingRuleStatus(rules, testClock);

  it('activates a draft and bumps its version', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1 })]);

    const active = await changeStatus(rules).execute(1, 'active', 1, MANAGER);

    expect(active).toMatchObject({ status: 'active', version: 2 });
    expect(rules.actors).toEqual([MANAGER]);
  });

  it('archives an active rule', async () => {
    const rules = new InMemoryPricingRuleRepository([
      buildPricingRule({ id: 1, status: 'active', version: 2 }),
    ]);

    const archived = await changeStatus(rules).execute(1, 'archived', 2, MANAGER);

    expect(archived.status).toBe('archived');
  });

  it('refuses a transition the lifecycle does not allow', async () => {
    const rules = new InMemoryPricingRuleRepository([
      buildPricingRule({ id: 1, status: 'archived' }),
    ]);

    const attempt = changeStatus(rules).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(
      new InvalidStatusTransitionError(1, 'archived', 'active'),
    );
  });

  it('fails when the client read an older version', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1, version: 3 })]);

    const attempt = changeStatus(rules).execute(1, 'archived', 2, MANAGER);

    await expect(attempt).rejects.toThrow(StaleVersionError);
    expect(rules.actors).toEqual([]);
  });

  it('refuses to activate a rule whose validity already ended', async () => {
    const rules = new InMemoryPricingRuleRepository([
      buildPricingRule({ id: 1, validUntil: new Date('2026-10-15T09:59:59Z') }),
    ]);

    const attempt = changeStatus(rules).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleExpiredError);
  });

  it('still archives a rule whose validity already ended', async () => {
    const rules = new InMemoryPricingRuleRepository([
      buildPricingRule({ id: 1, validUntil: new Date('2026-10-01T00:00:00Z') }),
    ]);

    const archived = await changeStatus(rules).execute(1, 'archived', 1, MANAGER);

    expect(archived.status).toBe('archived');
  });

  it('fails as stale when someone else changes the rule between the read and the write', async () => {
    const rule = buildPricingRule({ id: 1 });
    const rules = new InMemoryPricingRuleRepository([rule]);
    rules.overwriteBeforeNextWrite({ ...rule, version: 2 });

    const attempt = changeStatus(rules).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(StaleVersionError);
  });

  it('fails as missing when someone deletes the rule between the read and the write', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1 })]);
    rules.overwriteBeforeNextWrite({ deletedId: 1 });

    const attempt = changeStatus(rules).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = changeStatus(new InMemoryPricingRuleRepository()).execute(
      1,
      'archived',
      1,
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});

describe('DeletePricingRule', () => {
  it('deletes an unused draft', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1 })]);

    await new DeletePricingRule(rules).execute(1, MANAGER);

    expect(await rules.findById(1)).toBeUndefined();
    expect(rules.actors).toEqual([MANAGER]);
  });

  it.each(['active', 'archived'] as const)('refuses to delete an %s rule', async (status) => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1, status })]);

    const attempt = new DeletePricingRule(rules).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotDeletableError);
  });

  it('refuses to delete a draft a sale already used', async () => {
    const rules = new InMemoryPricingRuleRepository([buildPricingRule({ id: 1 })]);
    rules.usedRuleIds.add(1);

    const attempt = new DeletePricingRule(rules).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotDeletableError);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = new DeletePricingRule(new InMemoryPricingRuleRepository()).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});
