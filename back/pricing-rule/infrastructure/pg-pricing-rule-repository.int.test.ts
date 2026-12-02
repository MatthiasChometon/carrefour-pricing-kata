import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  insertCategory,
  insertProduct,
  insertSale,
  validEan,
} from '../../catalog/testing/public.ts';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../testing/clear-test-data.ts';
import type { PricingRuleQuery } from '../domain/listing/pricing-rule-query.type.ts';
import type { PricingRuleDefinitionInput } from '../domain/rule/definition/pricing-rule-definition-input.type.ts';
import { PricingRule } from '../domain/rule/pricing-rule.ts';
import type { PricingRuleSnapshot } from '../domain/rule/pricing-rule-snapshot.type.ts';
import { DeletePricingRule } from '../domain/delete-pricing-rule.use-case.ts';
import { PricingRuleNotDeletableError } from '../domain/pricing-rule-not-deletable.error.ts';
import { PricingRuleNotFoundError } from '../domain/pricing-rule-not-found.error.ts';
import { readPricingRuleAudit } from '../testing/audit-log.reader.ts';
import { RecordingEventPublisher } from '../testing/recording-event-publisher.ts';
import { waitUntilBlockedOnLock } from '../testing/blocked-on-lock.ts';
import { insertSaleLineUsingRule } from '../testing/sale-line.builder.ts';
import { TEST_NOW, testClock } from '../testing/test-clock.ts';
import { PgPricingRuleRepository } from './pg-pricing-rule-repository.ts';

const MANAGER = '42';

/** What a manager edits, out of a snapshot: the fields a round trip must keep. */
const definitionOf = ({
  name,
  description,
  discount,
  target,
  segmentCode,
  validFrom,
  validUntil,
  priority,
  stackable,
  windows,
}: PricingRuleSnapshot): Partial<PricingRuleSnapshot> => ({
  name,
  description,
  discount,
  target,
  segmentCode,
  validFrom,
  validUntil,
  priority,
  stackable,
  windows,
});

describe('PgPricingRuleRepository', () => {
  let pool: Pool;
  let repository: PgPricingRuleRepository;
  let categoryId: number;
  let productId: number;

  const definition = (
    overrides: Partial<PricingRuleDefinitionInput> = {},
  ): PricingRuleDefinitionInput => ({
    name: 'Coffee -10 %',
    description: 'Loyalty week',
    discount: { kind: 'percentage', percentageOff: 12.5 },
    target: { productId, categoryId: undefined },
    segmentCode: 'loyalty',
    validFrom: new Date('2026-09-30T22:00:00Z'),
    validUntil: new Date('2026-10-31T23:00:00Z'),
    priority: 10,
    stackable: false,
    windows: [],
    ...overrides,
  });

  const draftOf = async (
    overrides: Partial<PricingRuleDefinitionInput> = {},
  ): Promise<PricingRule> =>
    PricingRule.create(await repository.nextId(), definition(overrides), TEST_NOW);

  const added = async (overrides: Partial<PricingRuleDefinitionInput> = {}): Promise<PricingRule> =>
    await repository.add(await draftOf(overrides), MANAGER);

  /** Rereads the rule, applies `change` and saves it, as a use case does. */
  const changed = async (
    id: number,
    change: (rule: PricingRule) => void,
  ): Promise<PricingRule | undefined> => {
    const rule = await repository.findById(id);
    if (rule === undefined) {
      throw new Error(`No rule ${String(id)}`);
    }
    change(rule);
    return await repository.save(rule, MANAGER);
  };

  const activated = async (id: number): Promise<PricingRule | undefined> =>
    await changed(id, (rule) => {
      rule.activate(rule.version, TEST_NOW);
    });

  const page = (filters: Partial<PricingRuleQuery> = {}): PricingRuleQuery => ({
    sort: 'priority',
    order: 'desc',
    page: 1,
    pageSize: 20,
    ...filters,
  });

  beforeAll(() => {
    pool = createTestPool();
    repository = new PgPricingRuleRepository(pool);
  });

  beforeEach(async () => {
    await clearTestData(pool);
    categoryId = await insertCategory(pool);
    productId = await insertProduct(pool, categoryId);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('nextId, add and findById', () => {
    it('hands out a new id each time', async () => {
      const ids = [await repository.nextId(), await repository.nextId()];

      expect(ids[1]).toBeGreaterThan(ids[0] ?? Number.POSITIVE_INFINITY);
    });

    it('stores a draft at version 1 under its id and reads every field back', async () => {
      const windows = [
        { isoWeekday: 1, startsAt: '08:00', endsAt: '10:30' },
        { isoWeekday: 7, startsAt: '18:00', endsAt: '24:00' },
      ];
      const draft = await draftOf({ windows });

      const created = await repository.add(draft, MANAGER);

      expect((await repository.findById(draft.id))?.toSnapshot()).toEqual(created.toSnapshot());
      expect(created.toSnapshot()).toMatchObject({
        ...definitionOf(draft.toSnapshot()),
        id: draft.id,
        status: 'draft',
        version: 1,
      });
    });

    it.each<[string, Partial<PricingRuleDefinitionInput>]>([
      [
        'a fixed amount on a category',
        {
          discount: { kind: 'fixed_amount', amountOffCents: 150 },
          target: { productId: undefined, categoryId: 1 },
          segmentCode: undefined,
          validUntil: undefined,
          description: undefined,
        },
      ],
      ['a buy 2 get 1', { discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 } }],
    ])('round-trips %s', async (_case, overrides) => {
      const draft = await draftOf(overrides);

      const created = await repository.add(draft, MANAGER);

      expect(definitionOf(created.toSnapshot())).toEqual(definitionOf(draft.toSnapshot()));
    });

    it('attributes the creation to the actor in the audit trail', async () => {
      const created = await added();

      expect(await readPricingRuleAudit(pool, created.id)).toEqual([
        { action: 'INSERT', actor: MANAGER },
      ]);
    });

    // The aggregate refuses overlapping windows; this bypasses it to prove the database does too.
    it('stores nothing when two windows share a weekday and a start (23505)', async () => {
      const draft = PricingRule.reconstitute({
        ...(await draftOf()).toSnapshot(),
        windows: [
          { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' },
          { isoWeekday: 6, startsAt: '18:00', endsAt: '21:00' },
        ],
      });

      const attempt = repository.add(draft, MANAGER);

      await expect(attempt).rejects.toMatchObject({ code: '23505' });
      expect((await repository.list(page())).total).toBe(0);
    });

    it('stores nothing when the target does not exist', async () => {
      const attempt = added({ target: { productId: 999, categoryId: undefined } });

      await expect(attempt).rejects.toMatchObject({ code: '23503' });
      expect((await repository.list(page())).total).toBe(0);
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.findById(999)).toBeUndefined();
    });
  });

  describe('save', () => {
    it('stores the patched definition and windows, and increments the version', async () => {
      const created = await added({
        windows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' }],
      });
      const windows = [{ isoWeekday: 5, startsAt: '17:00', endsAt: '19:00' }];

      const saved = await changed(created.id, (rule) => {
        rule.patch({ version: 1, name: 'Renamed', windows }, TEST_NOW);
      });

      expect(saved?.toSnapshot()).toMatchObject({ name: 'Renamed', windows, version: 2 });
      expect(await readPricingRuleAudit(pool, created.id)).toEqual([
        { action: 'INSERT', actor: MANAGER },
        { action: 'UPDATE', actor: MANAGER },
      ]);
    });

    it('writes nothing when the rule is no longer at the version it was read at', async () => {
      const created = await added();
      const stale = PricingRule.reconstitute({ ...created.toSnapshot(), version: 2, name: 'Late' });

      const saved = await repository.save(stale, MANAGER);

      expect(saved).toBeUndefined();
      expect((await repository.findById(created.id))?.toSnapshot()).toEqual(created.toSnapshot());
    });

    // The aggregate refuses to patch an archived rule; this bypasses it to prove the SQL does too.
    it('writes nothing to an archived rule', async () => {
      const created = await added();
      const archived = await changed(created.id, (rule) => {
        rule.archive(1, TEST_NOW);
      });
      const revived = PricingRule.reconstitute({
        ...(archived?.toSnapshot() ?? created.toSnapshot()),
        name: 'Revived',
      });

      const saved = await repository.save(revived, MANAGER);

      expect(saved).toBeUndefined();
    });

    it('lets only one of two concurrent saves of the same version win', async () => {
      const created = await added();
      const [first, second] = [
        PricingRule.reconstitute(created.toSnapshot()),
        PricingRule.reconstitute(created.toSnapshot()),
      ];
      first.patch({ version: 1, name: 'First' }, TEST_NOW);
      second.patch({ version: 1, name: 'Second' }, TEST_NOW);

      const results = await Promise.all([
        repository.save(first, MANAGER),
        repository.save(second, MANAGER),
      ]);

      expect(results.filter((result) => result !== undefined)).toHaveLength(1);
      expect((await repository.findById(created.id))?.version).toBe(2);
    });

    it('stamps the activation and the archiving with the time of their transaction', async () => {
      const created = await added();

      const active = await activated(created.id);
      const archived = await changed(created.id, (rule) => {
        rule.archive(2, TEST_NOW);
      });

      const { rows } = await pool.query<{ occurred_at: Date }>(
        `select occurred_at from audit_log
         where table_name = 'pricing_rule' and row_id = $1 and action = 'UPDATE'
         order by id`,
        [created.id],
      );
      expect(archived?.toSnapshot()).toMatchObject({
        status: 'archived',
        version: 3,
        activatedAt: active?.toSnapshot().updatedAt,
        archivedAt: archived?.toSnapshot().updatedAt,
      });
      expect([active?.toSnapshot().activatedAt, archived?.toSnapshot().archivedAt]).toEqual(
        rows.map((row) => row.occurred_at),
      );
    });

    it('keeps the activation instant when an active rule is saved again', async () => {
      const created = await added();
      const active = await activated(created.id);

      const renamed = await changed(created.id, (rule) => {
        rule.patch({ version: 2, name: 'Renamed' }, TEST_NOW);
      });

      expect(renamed?.toSnapshot().activatedAt).toEqual(active?.toSnapshot().activatedAt);
    });

    it('archives a draft without ever activating it', async () => {
      const created = await added();

      await changed(created.id, (rule) => {
        rule.archive(1, TEST_NOW);
      });

      const { rows } = await pool.query(
        'select activated_at, archived_at is not null as archived from pricing_rule where id = $1',
        [created.id],
      );
      expect(rows).toEqual([{ activated_at: null, archived: true }]);
    });
  });

  describe('delete', () => {
    it('deletes an unused draft with its windows and audits who did it', async () => {
      const created = await added({
        windows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' }],
      });

      expect(await repository.delete(created, MANAGER)).toBe(true);
      expect(await repository.findById(created.id)).toBeUndefined();
      expect(await readPricingRuleAudit(pool, created.id)).toContainEqual({
        action: 'DELETE',
        actor: MANAGER,
      });
    });

    it('keeps a draft some sale line refers to', async () => {
      const created = await added();
      const saleId = await insertSale(pool);
      await insertSaleLineUsingRule(pool, { saleId, productId, ruleId: created.id });

      expect(await repository.delete(created, MANAGER)).toBe(false);
      expect(await repository.findById(created.id)).toBeDefined();
    });

    it('keeps a draft a sale line is being attached to while it deletes (23503)', async () => {
      const created = await added();
      const saleId = await insertSale(pool);
      const seller = await pool.connect();
      try {
        await seller.query('begin');
        await insertSaleLineUsingRule(seller, { saleId, productId, ruleId: created.id });

        // NOT EXISTS cannot see the uncommitted line: the delete goes ahead and waits for the
        // row lock the line's foreign key check holds, then fails on the committed line.
        const deletion = repository.delete(created, MANAGER);
        await waitUntilBlockedOnLock(pool, 'delete from pricing_rule');
        await seller.query('commit');

        expect(await deletion).toBe(false);
      } finally {
        seller.release();
      }
      expect(await repository.findById(created.id)).toBeDefined();
    });

    it('keeps a draft changed since it was read', async () => {
      const created = await added();
      await changed(created.id, (rule) => {
        rule.patch({ version: 1, name: 'Renamed' }, TEST_NOW);
      });

      expect(await repository.delete(created, MANAGER)).toBe(false);
      expect(await repository.findById(created.id)).toBeDefined();
    });

    // The aggregate refuses to delete an active rule; this bypasses it to prove the SQL does too.
    it('keeps an active rule', async () => {
      const created = await added();
      const active = await activated(created.id);

      expect(active).toBeDefined();
      expect(await repository.delete(active ?? created, MANAGER)).toBe(false);
    });
  });

  describe('DeletePricingRule, when someone else writes between its read and its delete', () => {
    /** A store whose first delete lets `interfere` write first, as a concurrent request would. */
    const racedBy = (interfere: (id: number) => Promise<unknown>): PgPricingRuleRepository => {
      let raced = false;
      return new (class extends PgPricingRuleRepository {
        override async delete(rule: PricingRule, actor: string): Promise<boolean> {
          if (!raced) {
            raced = true;
            await interfere(rule.id);
          }
          return await super.delete(rule, actor);
        }
      })(pool);
    };

    const deleteWith = (
      rules: PgPricingRuleRepository,
      id: number,
    ): { done: Promise<void>; events: RecordingEventPublisher } => {
      const events = new RecordingEventPublisher();
      return { done: new DeletePricingRule(rules, events, testClock).execute(id, MANAGER), events };
    };

    it('reads the draft again and deletes it at its new version', async () => {
      const created = await added();
      const rules = racedBy((id) =>
        changed(id, (rule) => {
          rule.patch({ version: 1, name: 'Renamed' }, TEST_NOW);
        }),
      );

      const { done, events } = deleteWith(rules, created.id);

      await expect(done).resolves.toBeUndefined();
      expect(await repository.findById(created.id)).toBeUndefined();
      expect(events.types).toEqual(['PricingRuleDeleted']);
    });

    it('refuses as not deletable once the draft was activated', async () => {
      const created = await added();
      const rules = racedBy(activated);

      const { done, events } = deleteWith(rules, created.id);

      await expect(done).rejects.toThrow(PricingRuleNotDeletableError);
      expect(events.published).toEqual([]);
    });

    it('fails as missing once the draft was deleted', async () => {
      const created = await added();
      const rules = racedBy(async (id) => {
        await pool.query('delete from pricing_rule where id = $1', [id]);
      });

      const { done } = deleteWith(rules, created.id);

      await expect(done).rejects.toThrow(PricingRuleNotFoundError);
    });
  });

  describe('list', () => {
    it('orders by priority then id and pages with the total count', async () => {
      const low = await added({ priority: 1 });
      const highA = await added({ priority: 90 });
      const highB = await added({ priority: 90 });

      const first = await repository.list(page({ pageSize: 2 }));
      const second = await repository.list(page({ page: 2, pageSize: 2 }));

      expect(first.items.map((rule) => rule.id)).toEqual([highA.id, highB.id]);
      expect(second.items.map((rule) => rule.id)).toEqual([low.id]);
      expect([first.total, second.total]).toEqual([3, 3]);
    });

    it.each([
      ['name', 'asc', ['Apple', 'Banana', 'Cherry']],
      ['name', 'desc', ['Cherry', 'Banana', 'Apple']],
      ['priority', 'asc', ['Banana', 'Cherry', 'Apple']],
      ['validFrom', 'desc', ['Cherry', 'Apple', 'Banana']],
    ] as const)('sorts by %s %s', async (sort, order, expected) => {
      await added({ name: 'Apple', priority: 30, validFrom: new Date('2026-09-02T00:00:00Z') });
      await added({ name: 'Banana', priority: 10, validFrom: new Date('2026-09-01T00:00:00Z') });
      await added({ name: 'Cherry', priority: 20, validFrom: new Date('2026-09-03T00:00:00Z') });

      const result = await repository.list(page({ sort, order }));

      expect(result.items.map((rule) => rule.name)).toEqual(expected);
    });

    it('still counts the matches past the last page', async () => {
      await added();

      const result = await repository.list(page({ page: 5 }));

      expect(result).toMatchObject({ items: [], total: 1, page: 5 });
    });

    it('combines the status, kind, target and segment filters', async () => {
      const otherProductId = await insertProduct(pool, categoryId, { ean: validEan(2) });
      const wanted = await added();
      await added({ segmentCode: 'pass' });
      await added({ target: { productId: otherProductId, categoryId: undefined } });
      await added({ discount: { kind: 'fixed_amount', amountOffCents: 50 } });
      await added({ target: { productId: undefined, categoryId } });

      const result = await repository.list(
        page({ status: 'draft', kind: 'percentage', productId, segmentCode: 'loyalty' }),
      );
      const byCategory = await repository.list(page({ categoryId }));

      expect(result.items.map((rule) => rule.id)).toEqual([wanted.id]);
      expect(byCategory.total).toBe(1);
    });

    it('keeps only the rules in force at the activeAt instant, Paris time windows included', async () => {
      const activate = async (overrides: Partial<PricingRuleDefinitionInput>): Promise<number> => {
        const { id } = await added(overrides);
        await activated(id);
        return id;
      };
      const always = await activate({});
      const saturdayEvening = await activate({
        windows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
      });
      await activate({ windows: [{ isoWeekday: 6, startsAt: '08:00', endsAt: '10:00' }] });
      await activate({ validFrom: new Date('2026-10-20T00:00:00Z'), validUntil: undefined });
      await added();

      // Saturday 3 October 2026, 18:30 in Paris (UTC+2).
      const result = await repository.list(page({ activeAt: new Date('2026-10-03T16:30:00Z') }));

      expect(result.items.map((rule) => rule.id)).toEqual([always, saturdayEvening]);
    });
  });
});
