import { describe, expect, it } from 'vitest';
import { InMemoryPricingRuleRepository } from '../testing/in-memory-pricing-rule-repository.ts';
import { buildDefinitionInput, buildSnapshot } from '../testing/pricing-rule.builder.ts';
import { RecordingEventPublisher } from '../testing/recording-event-publisher.ts';
import { TEST_NOW, testClock } from '../testing/test-clock.ts';
import { CreatePricingRule } from './create-pricing-rule.use-case.ts';
import { DeletePricingRule } from './delete-pricing-rule.use-case.ts';
import { PricingRuleExpiredError } from './status/pricing-rule-expired.error.ts';
import { StaleVersionError } from './editing/stale-version.error.ts';
import { UpdatePricingRule } from './editing/update-pricing-rule.use-case.ts';
import { GetPricingRule } from './get-pricing-rule.use-case.ts';
import { ListPricingRules } from './listing/list-pricing-rules.use-case.ts';
import { PricingRuleNotDeletableError } from './pricing-rule-not-deletable.error.ts';
import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import type { PricingRuleSnapshot } from './rule/pricing-rule-snapshot.type.ts';
import { InvalidPricingRuleError } from './rule/violations/invalid-pricing-rule.error.ts';
import { ArchivedRuleImmutableError } from './status/archived-rule-immutable.error.ts';
import { ChangePricingRuleStatus } from './status/change-pricing-rule-status.use-case.ts';
import { InvalidStatusTransitionError } from './status/invalid-status-transition.error.ts';

const MANAGER = '42';

type Store = { rules: InMemoryPricingRuleRepository; events: RecordingEventPublisher };

const storeOf = (...snapshots: PricingRuleSnapshot[]): Store => ({
  rules: new InMemoryPricingRuleRepository(snapshots),
  events: new RecordingEventPublisher(),
});

describe('CreatePricingRule', () => {
  it('stores a valid rule as a draft at version 1, on behalf of the actor', async () => {
    const { rules, events } = storeOf();

    const created = await new CreatePricingRule(rules, events, testClock).execute(
      buildDefinitionInput(),
      MANAGER,
    );

    expect(created.toSnapshot()).toMatchObject({
      id: 1,
      status: 'draft',
      version: 1,
      name: 'Coffee -10 %',
    });
    expect(rules.actors).toEqual([MANAGER]);
  });

  it('publishes the creation once the rule is stored', async () => {
    const { rules, events } = storeOf();

    await new CreatePricingRule(rules, events, testClock).execute(buildDefinitionInput(), MANAGER);

    expect(events.published).toEqual([
      { type: 'PricingRuleCreated', ruleId: 1, occurredAt: TEST_NOW, kind: 'percentage' },
    ]);
  });

  it('stores and publishes nothing when the definition breaks a rule', async () => {
    const { rules, events } = storeOf();

    const attempt = new CreatePricingRule(rules, events, testClock).execute(
      buildDefinitionInput({ priority: 5000 }),
      MANAGER,
    );

    await expect(attempt).rejects.toThrow(InvalidPricingRuleError);
    expect(rules.actors).toEqual([]);
    expect(events.published).toEqual([]);
  });
});

describe('GetPricingRule', () => {
  it('returns the rule', async () => {
    const { rules } = storeOf(buildSnapshot({ id: 3 }));

    const found = await new GetPricingRule(rules).execute(3);

    expect(found.toSnapshot()).toEqual(buildSnapshot({ id: 3 }));
  });

  it('fails when the rule does not exist', async () => {
    const attempt = new GetPricingRule(new InMemoryPricingRuleRepository()).execute(3);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});

describe('ListPricingRules', () => {
  it('returns the requested page with the total count', async () => {
    const { rules } = storeOf(
      buildSnapshot({ id: 1, priority: 5 }),
      buildSnapshot({ id: 2, priority: 50 }),
      buildSnapshot({ id: 3, priority: 5 }),
    );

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
  const update = ({ rules, events }: Store): UpdatePricingRule =>
    new UpdatePricingRule(rules, events, testClock);

  it('writes the patched definition at the next version and publishes the change', async () => {
    const store = storeOf(buildSnapshot({ id: 1, version: 2 }));

    const updated = await update(store).execute(1, { version: 2, priority: 99 }, MANAGER);

    expect(updated.toSnapshot()).toMatchObject({ priority: 99, version: 3, updatedAt: TEST_NOW });
    expect(store.rules.actors).toEqual([MANAGER]);
    expect(store.events.published).toEqual([
      { type: 'PricingRuleUpdated', ruleId: 1, occurredAt: TEST_NOW, changedFields: ['priority'] },
    ]);
  });

  it('writes and publishes nothing for a patch that changes nothing, keeping the version', async () => {
    const store = storeOf(buildSnapshot({ id: 1, version: 2, priority: 10 }));

    const updated = await update(store).execute(1, { version: 2, priority: 10 }, MANAGER);

    expect(updated.version).toBe(2);
    expect(store.rules.actors).toEqual([]);
    expect(store.events.published).toEqual([]);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = update(storeOf()).execute(1, { version: 1 }, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });

  it('fails when the client read an older version, publishing nothing', async () => {
    const store = storeOf(buildSnapshot({ id: 1, version: 2 }));

    const attempt = update(store).execute(1, { version: 1, priority: 3 }, MANAGER);

    await expect(attempt).rejects.toThrow(StaleVersionError);
    expect(store.events.published).toEqual([]);
  });

  it('fails as stale when someone else changes the rule between the read and the write', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite(buildSnapshot({ id: 1, version: 2 }));

    const attempt = update(store).execute(1, { version: 1, priority: 3 }, MANAGER);

    await expect(attempt).rejects.toThrow(StaleVersionError);
    expect(store.events.published).toEqual([]);
  });

  it('fails as immutable when someone archives the rule between the read and the write', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite(buildSnapshot({ id: 1, status: 'archived', version: 2 }));

    const attempt = update(store).execute(1, { version: 1, priority: 3 }, MANAGER);

    await expect(attempt).rejects.toThrow(ArchivedRuleImmutableError);
  });

  it('fails as missing when someone deletes the rule between the read and the write', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite({ deletedId: 1 });

    const attempt = update(store).execute(1, { version: 1, priority: 3 }, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});

describe('ChangePricingRuleStatus', () => {
  const changeStatus = ({ rules, events }: Store): ChangePricingRuleStatus =>
    new ChangePricingRuleStatus(rules, events, testClock);

  it('activates a draft, bumps its version and publishes the activation', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));

    const active = await changeStatus(store).execute(1, 'active', 1, MANAGER);

    expect(active.toSnapshot()).toMatchObject({
      status: 'active',
      version: 2,
      activatedAt: TEST_NOW,
    });
    expect(store.rules.actors).toEqual([MANAGER]);
    expect(store.events.types).toEqual(['PricingRuleActivated']);
  });

  it('archives an active rule', async () => {
    const store = storeOf(buildSnapshot({ id: 1, status: 'active', version: 2 }));

    const archived = await changeStatus(store).execute(1, 'archived', 2, MANAGER);

    expect(archived.status).toBe('archived');
    expect(store.events.types).toEqual(['PricingRuleArchived']);
  });

  it('refuses a transition the lifecycle does not allow', async () => {
    const store = storeOf(buildSnapshot({ id: 1, status: 'archived' }));

    const attempt = changeStatus(store).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(
      new InvalidStatusTransitionError(1, 'archived', 'active'),
    );
  });

  it('fails when the client read an older version', async () => {
    const store = storeOf(buildSnapshot({ id: 1, version: 3 }));

    const attempt = changeStatus(store).execute(1, 'archived', 2, MANAGER);

    await expect(attempt).rejects.toThrow(StaleVersionError);
    expect(store.rules.actors).toEqual([]);
  });

  it('refuses to activate a rule whose validity already ended', async () => {
    const store = storeOf(buildSnapshot({ id: 1, validUntil: new Date('2026-10-15T09:59:59Z') }));

    const attempt = changeStatus(store).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleExpiredError);
  });

  it('fails as stale when someone else changes the rule between the read and the write', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite(buildSnapshot({ id: 1, version: 2 }));

    const attempt = changeStatus(store).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(StaleVersionError);
    expect(store.events.published).toEqual([]);
  });

  it('fails as missing when someone deletes the rule between the read and the write', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite({ deletedId: 1 });

    const attempt = changeStatus(store).execute(1, 'active', 1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = changeStatus(storeOf()).execute(1, 'archived', 1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});

describe('DeletePricingRule', () => {
  const remove = ({ rules, events }: Store): DeletePricingRule =>
    new DeletePricingRule(rules, events, testClock);

  it('deletes an unused draft and publishes the deletion', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));

    await remove(store).execute(1, MANAGER);

    expect(await store.rules.findById(1)).toBeUndefined();
    expect(store.rules.actors).toEqual([MANAGER]);
    expect(store.events.types).toEqual(['PricingRuleDeleted']);
  });

  it.each(['active', 'archived'] as const)('refuses to delete an %s rule', async (status) => {
    const store = storeOf(buildSnapshot({ id: 1, status }));

    const attempt = remove(store).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotDeletableError);
  });

  it('refuses to delete a draft a sale already used, publishing nothing', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.usedRuleIds.add(1);

    const attempt = remove(store).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotDeletableError);
    expect(store.events.published).toEqual([]);
  });

  it('deletes the draft again, once, when someone else changed it after the read', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite(buildSnapshot({ id: 1, version: 2 }));

    await remove(store).execute(1, MANAGER);

    expect(await store.rules.findById(1)).toBeUndefined();
    expect(store.events.types).toEqual(['PricingRuleDeleted']);
  });

  it('fails as missing when someone else deleted the draft after the read', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite({ deletedId: 1 });

    const attempt = remove(store).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });

  it('refuses as not deletable when someone else activated the draft after the read', async () => {
    const store = storeOf(buildSnapshot({ id: 1 }));
    store.rules.overwriteBeforeNextWrite(buildSnapshot({ id: 1, version: 2, status: 'active' }));

    const attempt = remove(store).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotDeletableError);
    expect(store.events.published).toEqual([]);
  });

  it('fails when the rule does not exist', async () => {
    const attempt = remove(storeOf()).execute(1, MANAGER);

    await expect(attempt).rejects.toThrow(PricingRuleNotFoundError);
  });
});
