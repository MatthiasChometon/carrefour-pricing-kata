import type { Pool, PoolClient } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  insertCategory,
  insertProduct,
  insertSale,
  validEan,
} from '../../catalog/testing/public.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../../pricing-rule/testing/public.ts';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../testing/clear-test-data.ts';

describe('schema constraints', () => {
  let pool: Pool;
  let categoryId: number;
  let productId: number;

  beforeAll(() => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await clearTestData(pool);
    categoryId = await insertCategory(pool);
    productId = await insertProduct(pool, categoryId);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('product', () => {
    it.each([
      ['a non numeric EAN', 'ABCDEFGHIJKLM'],
      ['a 12 digit EAN', '301762042200'],
      ['a wrong check digit', '3017620422004'],
    ])('rejects %s', async (_label, ean) => {
      const insertion = insertProduct(pool, categoryId, { ean });

      await expect(insertion).rejects.toMatchObject({ constraint: 'product_ean_ck' });
    });

    it('accepts a valid EAN-13', async () => {
      const insertion = insertProduct(pool, categoryId, { ean: validEan(42) });

      await expect(insertion).resolves.toBeTypeOf('number');
    });

    it('rejects a non positive base price', async () => {
      const insertion = insertProduct(pool, categoryId, { ean: validEan(2), basePriceCents: 0 });

      await expect(insertion).rejects.toMatchObject({ constraint: 'product_base_price_ck' });
    });
  });

  describe('pricing rule', () => {
    const rejectedRules: [string, string, Partial<PricingRuleRow>][] = [
      ['a 0 percent discount', 'pricing_rule_percentage_range_ck', { percentage_off: 0 }],
      ['a 100.01 percent discount', 'pricing_rule_percentage_range_ck', { percentage_off: 100.01 }],
      [
        'a rule targeting a product and a category',
        'pricing_rule_single_target_ck',
        { category_id: 1 },
      ],
      [
        'a rule targeting nothing',
        'pricing_rule_single_target_ck',
        { product_id: null, category_id: null },
      ],
      [
        'a percentage rule without percentage',
        'pricing_rule_percentage_columns_ck',
        { percentage_off: null },
      ],
      [
        'a percentage rule carrying an amount',
        'pricing_rule_percentage_columns_ck',
        { amount_off_cents: 100 },
      ],
      [
        'a fixed amount rule carrying a percentage',
        'pricing_rule_fixed_amount_columns_ck',
        { kind: 'fixed_amount', amount_off_cents: 100 },
      ],
      [
        'a buy X get Y rule without get quantity',
        'pricing_rule_buy_x_get_y_columns_ck',
        { kind: 'buy_x_get_y', percentage_off: null, buy_quantity: 1 },
      ],
      [
        'a validity ending before it starts',
        'pricing_rule_period_ck',
        { valid_from: '2026-10-01T00:00:00Z', valid_until: '2026-09-01T00:00:00Z' },
      ],
      ['a priority above 1000', 'pricing_rule_priority_ck', { priority: 1001 }],
    ];

    it.each(rejectedRules)('rejects %s', async (_label, constraint, overrides) => {
      const insertion = insertPricingRule(pool, buildPricingRule(productId, overrides));

      await expect(insertion).rejects.toMatchObject({ constraint });
    });

    it.each([
      ['percentage', { percentage_off: 100 }],
      ['fixed_amount', { kind: 'fixed_amount', percentage_off: null, amount_off_cents: 100 }],
      [
        'buy_x_get_y',
        { kind: 'buy_x_get_y', percentage_off: null, buy_quantity: 1, get_quantity: 1 },
      ],
    ] satisfies [string, Partial<PricingRuleRow>][])(
      'accepts a valid %s rule',
      async (_kind, overrides) => {
        const insertion = insertPricingRule(pool, buildPricingRule(productId, overrides));

        await expect(insertion).resolves.toBeTypeOf('number');
      },
    );

    it('rejects a time window ending before it starts', async () => {
      const ruleId = await insertPricingRule(pool, buildPricingRule(productId));

      const insertion = pool.query(
        `insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
         values ($1, 6, '19:00', '17:00')`,
        [ruleId],
      );

      await expect(insertion).rejects.toMatchObject({
        constraint: 'pricing_rule_time_window_order_ck',
      });
    });
  });

  describe('sale line', () => {
    it('rejects a discount larger than the line amount', async () => {
      const saleId = await insertSale(pool);

      const insertion = pool.query(
        `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents)
         values ($1, $2, 2, 100, 201)`,
        [saleId, productId],
      );

      await expect(insertion).rejects.toMatchObject({ constraint: 'sale_line_total_ck' });
    });

    it('computes the line total from quantity, price and discount', async () => {
      const saleId = await insertSale(pool);
      const ruleId = await insertPricingRule(pool, buildPricingRule(productId));

      const { rows } = await pool.query<{ line_total_cents: number }>(
        `with line as (
           insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents,
                                  discount_cents)
           values ($1, $2, 3, 250, 100) returning id, line_total_cents
         ), applied as (
           insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
           select id, $3, 1, 100 from line
         )
         select line_total_cents from line`,
        [saleId, productId, ruleId],
      );

      expect(rows[0]?.line_total_cents).toBe(650);
    });

    describe('discount, sum of the applied rules (checked at commit)', () => {
      const insertLine = async (client: PoolClient, discountCents: number): Promise<string> => {
        const { rows } = await client.query<{ id: string }>(
          `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents,
                                  discount_cents)
           values ($1, $2, 2, 250, $3) returning id`,
          [await insertSale(pool), productId, discountCents],
        );
        return rows[0]?.id ?? '';
      };

      const applyRule = async (
        client: PoolClient,
        lineId: string,
        rank: number,
        discountCents: number,
      ): Promise<void> => {
        const ruleId = await insertPricingRule(pool, buildPricingRule(productId));
        await client.query(
          `insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
           values ($1, $2, $3, $4)`,
          [lineId, ruleId, rank, discountCents],
        );
      };

      const inTransaction = async (write: (client: PoolClient) => Promise<void>): Promise<void> => {
        const client = await pool.connect();
        try {
          await client.query('begin');
          await write(client);
          await client.query('commit');
        } catch (error) {
          await client.query('rollback');
          throw error;
        } finally {
          client.release();
        }
      };

      it('commits a line whose discount is the sum of its applied rules', async () => {
        const commit = inTransaction(async (client) => {
          const lineId = await insertLine(client, 80);
          await applyRule(client, lineId, 1, 50);
          await applyRule(client, lineId, 2, 30);
        });

        await expect(commit).resolves.toBeUndefined();
      });

      it('accepts every statement but rejects the commit when the sum differs', async () => {
        const client = await pool.connect();
        try {
          await client.query('begin');
          const lineId = await insertLine(client, 80);
          await applyRule(client, lineId, 1, 50);

          const commit = client.query('commit');

          await expect(commit).rejects.toMatchObject({
            code: '23514',
            constraint: 'sale_line_applied_discount_ck',
          });
        } finally {
          client.release();
        }
      });

      it('rejects at commit the delete of one of the applied rules of a line', async () => {
        let lineId = '';
        await inTransaction(async (client) => {
          lineId = await insertLine(client, 80);
          await applyRule(client, lineId, 1, 50);
          await applyRule(client, lineId, 2, 30);
        });

        const commit = inTransaction(async (client) => {
          await client.query(
            'delete from sale_line_applied_rule where sale_line_id = $1 and rank = 2',
            [lineId],
          );
        });

        await expect(commit).rejects.toMatchObject({
          code: '23514',
          constraint: 'sale_line_applied_discount_ck',
        });
      });

      it('accepts the delete of a line, its applied rules deleted by cascade', async () => {
        let lineId = '';
        await inTransaction(async (client) => {
          lineId = await insertLine(client, 80);
          await applyRule(client, lineId, 1, 50);
          await applyRule(client, lineId, 2, 30);
        });

        await inTransaction(async (client) => {
          await client.query('delete from sale_line where id = $1', [lineId]);
        });

        const { rows } = await pool.query(
          'select 1 from sale_line_applied_rule where sale_line_id = $1',
          [lineId],
        );
        expect(rows).toEqual([]);
      });
    });
  });
});
