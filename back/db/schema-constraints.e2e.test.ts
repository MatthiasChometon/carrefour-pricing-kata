import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  insertCategory,
  insertProduct,
  insertSale,
  validEan,
} from '../shared/infrastructure/testing/catalog.builder.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../shared/infrastructure/testing/pricing-rule.builder.ts';
import { clearTestData, createTestPool } from '../shared/infrastructure/testing/test-pool.ts';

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

      const { rows } = await pool.query<{ line_total_cents: number }>(
        `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents)
         values ($1, $2, 3, 250, 100) returning line_total_cents`,
        [saleId, productId],
      );

      expect(rows[0]?.line_total_cents).toBe(650);
    });
  });
});
