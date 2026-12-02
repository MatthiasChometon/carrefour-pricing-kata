import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  insertCategory,
  insertProduct,
  insertSale,
  validEan,
} from '../../shared/infrastructure/testing/catalog.builder.ts';
import { clearTestData, createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import type { PricingRuleDefinition } from '../domain/pricing-rule-definition.type.ts';
import type { PricingRuleQuery } from '../domain/pricing-rule-query.type.ts';
import { readPricingRuleAudit } from '../testing/audit-log.reader.ts';
import { waitUntilBlockedOnLock } from '../testing/blocked-on-lock.ts';
import { insertSaleLineUsingRule } from '../testing/sale-line.builder.ts';
import { PgPricingRuleRepository } from './pg-pricing-rule-repository.ts';

const MANAGER = '42';

describe('PgPricingRuleRepository', () => {
  let pool: Pool;
  let repository: PgPricingRuleRepository;
  let categoryId: number;
  let productId: number;

  const definition = (overrides: Partial<PricingRuleDefinition> = {}): PricingRuleDefinition => ({
    name: 'Coffee -10 %',
    description: 'Loyalty week',
    discount: { kind: 'percentage', percentageOff: 12.5 },
    target: { type: 'product', productId },
    segmentCode: 'loyalty',
    validFrom: new Date('2026-09-30T22:00:00Z'),
    validUntil: new Date('2026-10-31T23:00:00Z'),
    priority: 10,
    stackable: false,
    windows: [],
    ...overrides,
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

  describe('create and findById', () => {
    it('stores a draft at version 1 and reads every field back', async () => {
      const windows = [
        { isoWeekday: 1, startsAt: '08:00', endsAt: '10:30' },
        { isoWeekday: 7, startsAt: '18:00', endsAt: '24:00' },
      ];

      const created = await repository.create(definition({ windows }), MANAGER);

      expect(await repository.findById(created.id)).toEqual(created);
      expect(created).toMatchObject({
        ...definition({ windows }),
        status: 'draft',
        version: 1,
      });
    });

    it.each<[string, Partial<PricingRuleDefinition>]>([
      [
        'a fixed amount on a category',
        {
          discount: { kind: 'fixed_amount', amountOffCents: 150 },
          target: { type: 'category', categoryId: 1 },
          segmentCode: undefined,
          validUntil: undefined,
          description: undefined,
        },
      ],
      ['a buy 2 get 1', { discount: { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 } }],
    ])('round-trips %s', async (_case, overrides) => {
      const created = await repository.create(definition(overrides), MANAGER);

      expect(created).toMatchObject(definition(overrides));
    });

    it('attributes the creation to the actor in the audit trail', async () => {
      const created = await repository.create(definition(), MANAGER);

      expect(await readPricingRuleAudit(pool, created.id)).toEqual([
        { action: 'INSERT', actor: MANAGER },
      ]);
    });

    // The domain refuses overlapping windows; this bypasses it to prove the database does too.
    it('stores nothing when two windows share a weekday and a start (23505)', async () => {
      const attempt = repository.create(
        definition({
          windows: [
            { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' },
            { isoWeekday: 6, startsAt: '18:00', endsAt: '21:00' },
          ],
        }),
        MANAGER,
      );

      await expect(attempt).rejects.toMatchObject({ code: '23505' });
      expect((await repository.list(page())).total).toBe(0);
    });

    it('stores nothing when the target does not exist', async () => {
      const attempt = repository.create(
        definition({ target: { type: 'product', productId: 999 } }),
        MANAGER,
      );

      await expect(attempt).rejects.toMatchObject({ code: '23503' });
      expect((await repository.list(page())).total).toBe(0);
    });

    it('returns undefined for an unknown id', async () => {
      expect(await repository.findById(999)).toBeUndefined();
    });
  });

  describe('update', () => {
    it('replaces the definition and the windows, and increments the version', async () => {
      const created = await repository.create(
        definition({ windows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' }] }),
        MANAGER,
      );
      const windows = [{ isoWeekday: 5, startsAt: '17:00', endsAt: '19:00' }];

      const updated = await repository.update(
        created.id,
        1,
        definition({ name: 'Renamed', windows }),
        MANAGER,
      );

      expect(updated).toMatchObject({ name: 'Renamed', windows, version: 2 });
      expect(await readPricingRuleAudit(pool, created.id)).toEqual([
        { action: 'INSERT', actor: MANAGER },
        { action: 'UPDATE', actor: MANAGER },
      ]);
    });

    it('writes nothing when the version does not match', async () => {
      const created = await repository.create(definition(), MANAGER);

      const updated = await repository.update(created.id, 2, definition({ name: 'Late' }), MANAGER);

      expect(updated).toBeUndefined();
      expect(await repository.findById(created.id)).toEqual(created);
    });

    it('writes nothing to an archived rule', async () => {
      const created = await repository.create(definition(), MANAGER);
      await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'archived', from: ['draft'] },
        MANAGER,
      );

      const updated = await repository.update(created.id, 2, definition({ name: 'Late' }), MANAGER);

      expect(updated).toBeUndefined();
    });

    it('lets only one of two concurrent updates of the same version win', async () => {
      const created = await repository.create(definition(), MANAGER);

      const results = await Promise.all([
        repository.update(created.id, 1, definition({ name: 'First' }), MANAGER),
        repository.update(created.id, 1, definition({ name: 'Second' }), MANAGER),
      ]);

      expect(results.filter((result) => result !== undefined)).toHaveLength(1);
      expect((await repository.findById(created.id))?.version).toBe(2);
    });
  });

  describe('changeStatus', () => {
    it('moves the rule when its status is an allowed source', async () => {
      const created = await repository.create(definition(), MANAGER);

      const active = await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'active', from: ['draft'] },
        MANAGER,
      );

      expect(active).toMatchObject({ status: 'active', version: 2 });
    });

    it('stamps the activation, then the archiving, at the instants the audit trail records', async () => {
      const created = await repository.create(definition(), MANAGER);

      await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'active', from: ['draft'] },
        MANAGER,
      );
      await repository.changeStatus(
        { id: created.id, expectedVersion: 2, to: 'archived', from: ['draft', 'active'] },
        MANAGER,
      );

      const { rows } = await pool.query<{ stamped: Date[]; audited: Date[] }>(
        `select array[rule.activated_at, rule.archived_at] as stamped,
                (select array_agg(audit.occurred_at order by audit.id)
                 from audit_log as audit
                 where audit.table_name = 'pricing_rule' and audit.row_id = rule.id
                   and audit.action = 'UPDATE') as audited
         from pricing_rule as rule
         where rule.id = $1`,
        [created.id],
      );
      expect(rows[0]?.stamped).toEqual(rows[0]?.audited);
    });

    it('archives a draft without ever activating it', async () => {
      const created = await repository.create(definition(), MANAGER);

      await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'archived', from: ['draft', 'active'] },
        MANAGER,
      );

      const { rows } = await pool.query(
        'select activated_at, archived_at is not null as archived from pricing_rule where id = $1',
        [created.id],
      );
      expect(rows).toEqual([{ activated_at: null, archived: true }]);
    });

    it('leaves the rule alone otherwise', async () => {
      const created = await repository.create(definition(), MANAGER);

      const result = await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'active', from: ['archived'] },
        MANAGER,
      );

      expect(result).toBeUndefined();
      expect((await repository.findById(created.id))?.status).toBe('draft');
    });

    it('leaves the rule alone when it is no longer at the expected version', async () => {
      const created = await repository.create(definition(), MANAGER);
      await repository.update(created.id, 1, definition({ name: 'Renamed' }), MANAGER);

      const result = await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'active', from: ['draft'] },
        MANAGER,
      );

      expect(result).toBeUndefined();
      expect(await repository.findById(created.id)).toMatchObject({ status: 'draft', version: 2 });
    });
  });

  describe('deleteUnusedDraft', () => {
    it('deletes an unused draft with its windows and audits who did it', async () => {
      const created = await repository.create(
        definition({ windows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' }] }),
        MANAGER,
      );

      expect(await repository.deleteUnusedDraft(created.id, MANAGER)).toBe(true);
      expect(await repository.findById(created.id)).toBeUndefined();
      expect(await readPricingRuleAudit(pool, created.id)).toContainEqual({
        action: 'DELETE',
        actor: MANAGER,
      });
    });

    it('keeps a draft some sale line refers to', async () => {
      const created = await repository.create(definition(), MANAGER);
      const saleId = await insertSale(pool);
      await insertSaleLineUsingRule(pool, { saleId, productId, ruleId: created.id });

      expect(await repository.deleteUnusedDraft(created.id, MANAGER)).toBe(false);
      expect(await repository.findById(created.id)).toBeDefined();
    });

    it('keeps a draft a sale line is being attached to while it deletes (23503)', async () => {
      const created = await repository.create(definition(), MANAGER);
      const saleId = await insertSale(pool);
      const seller = await pool.connect();
      try {
        await seller.query('begin');
        await insertSaleLineUsingRule(seller, { saleId, productId, ruleId: created.id });

        // NOT EXISTS cannot see the uncommitted line: the delete goes ahead and waits for the
        // row lock the line's foreign key check holds, then fails on the committed line.
        const deletion = repository.deleteUnusedDraft(created.id, MANAGER);
        await waitUntilBlockedOnLock(pool, 'delete from pricing_rule');
        await seller.query('commit');

        expect(await deletion).toBe(false);
      } finally {
        seller.release();
      }
      expect(await repository.findById(created.id)).toBeDefined();
    });

    it('keeps an active rule', async () => {
      const created = await repository.create(definition(), MANAGER);
      await repository.changeStatus(
        { id: created.id, expectedVersion: 1, to: 'active', from: ['draft'] },
        MANAGER,
      );

      expect(await repository.deleteUnusedDraft(created.id, MANAGER)).toBe(false);
    });
  });

  describe('list', () => {
    it('orders by priority then id and pages with the total count', async () => {
      const low = await repository.create(definition({ priority: 1 }), MANAGER);
      const highA = await repository.create(definition({ priority: 90 }), MANAGER);
      const highB = await repository.create(definition({ priority: 90 }), MANAGER);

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
      await repository.create(
        definition({ name: 'Apple', priority: 30, validFrom: new Date('2026-09-02T00:00:00Z') }),
        MANAGER,
      );
      await repository.create(
        definition({ name: 'Banana', priority: 10, validFrom: new Date('2026-09-01T00:00:00Z') }),
        MANAGER,
      );
      await repository.create(
        definition({ name: 'Cherry', priority: 20, validFrom: new Date('2026-09-03T00:00:00Z') }),
        MANAGER,
      );

      const result = await repository.list(page({ sort, order }));

      expect(result.items.map((rule) => rule.name)).toEqual(expected);
    });

    it('still counts the matches past the last page', async () => {
      await repository.create(definition(), MANAGER);

      const result = await repository.list(page({ page: 5 }));

      expect(result).toMatchObject({ items: [], total: 1, page: 5 });
    });

    it('combines the status, kind, target and segment filters', async () => {
      const otherProductId = await insertProduct(pool, categoryId, { ean: validEan(2) });
      const wanted = await repository.create(definition(), MANAGER);
      await repository.create(definition({ segmentCode: 'pass' }), MANAGER);
      await repository.create(
        definition({ target: { type: 'product', productId: otherProductId } }),
        MANAGER,
      );
      await repository.create(
        definition({ discount: { kind: 'fixed_amount', amountOffCents: 50 } }),
        MANAGER,
      );
      await repository.create(definition({ target: { type: 'category', categoryId } }), MANAGER);

      const result = await repository.list(
        page({ status: 'draft', kind: 'percentage', productId, segmentCode: 'loyalty' }),
      );
      const byCategory = await repository.list(page({ categoryId }));

      expect(result.items.map((rule) => rule.id)).toEqual([wanted.id]);
      expect(byCategory.total).toBe(1);
    });

    it('keeps only the rules in force at the activeAt instant, Paris time windows included', async () => {
      const activate = async (overrides: Partial<PricingRuleDefinition>): Promise<number> => {
        const { id } = await repository.create(definition(overrides), MANAGER);
        await repository.changeStatus(
          { id: id, expectedVersion: 1, to: 'active', from: ['draft'] },
          MANAGER,
        );
        return id;
      };
      const always = await activate({});
      const saturdayEvening = await activate({
        windows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
      });
      await activate({ windows: [{ isoWeekday: 6, startsAt: '08:00', endsAt: '10:00' }] });
      await activate({ validFrom: new Date('2026-10-20T00:00:00Z'), validUntil: undefined });
      await repository.create(definition(), MANAGER);

      // Saturday 3 October 2026, 18:30 in Paris (UTC+2).
      const result = await repository.list(page({ activeAt: new Date('2026-10-03T16:30:00Z') }));

      expect(result.items.map((rule) => rule.id)).toEqual([always, saturdayEvening]);
    });
  });
});
