import type { Pool } from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  insertCategory,
  insertProduct,
  insertSale,
} from '../shared/infrastructure/testing/catalog.builder.ts';
import {
  buildPricingRule,
  insertPricingRule,
} from '../shared/infrastructure/testing/pricing-rule.builder.ts';
import { scratchDatabaseName } from '../shared/infrastructure/testing/test-database-url.ts';
import { type MigratedBefore, migrateBefore } from './testing/migrated-before.ts';

type AppliedRow = {
  sale_line_id: string;
  pricing_rule_id: string;
  rank: number;
  discount_cents: number;
};

describe('migration 0008: one row per applied rule', () => {
  let scratch: MigratedBefore;
  let pool: Pool;
  let productId: number;
  let ruleId: number;
  let saleId: number;

  beforeEach(async () => {
    scratch = await migrateBefore(
      scratchDatabaseName('backfill'),
      '0008_sale_line_applied_rule.sql',
    );
    pool = scratch.database.pool;
    productId = await insertProduct(pool, await insertCategory(pool));
    ruleId = await insertPricingRule(pool, buildPricingRule(productId));
    saleId = await insertSale(pool);
  });

  afterEach(async () => {
    await scratch.drop();
  });

  it('moves the rule of every discounted line to its own row, then drops the column', async () => {
    await pool.query(
      `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents,
                              pricing_rule_id)
       values ($1, $2, 2, 250, 50, $3), ($1, $2, 1, 250, 0, null)`,
      [saleId, productId, ruleId],
    );

    const applied = await scratch.runMigrationUnderTest();

    const { rows } = await pool.query<AppliedRow>('select * from sale_line_applied_rule');
    const { rows: columns } = await pool.query(
      `select from information_schema.columns
       where table_name = 'sale_line' and column_name = 'pricing_rule_id'`,
    );
    expect(applied.map((migration) => migration.version)).toEqual(['0008']);
    expect(rows).toEqual([
      { sale_line_id: '1', pricing_rule_id: String(ruleId), rank: 1, discount_cents: 50 },
    ]);
    expect(columns).toHaveLength(0);
  });

  it('aborts, changing nothing, on a line with a rule but no discount', async () => {
    await pool.query(
      `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents,
                              pricing_rule_id)
       values ($1, $2, 1, 250, 0, $3)`,
      [saleId, productId, ruleId],
    );

    const backfill = scratch.runMigrationUnderTest();

    await expect(backfill).rejects.toMatchObject({
      constraint: 'sale_line_applied_rule_discount_ck',
    });
    const { rows: tables } = await pool.query(
      `select from information_schema.tables where table_name = 'sale_line_applied_rule'`,
    );
    const { rows: columns } = await pool.query(
      `select from information_schema.columns
       where table_name = 'sale_line' and column_name = 'pricing_rule_id'`,
    );
    expect(tables).toHaveLength(0);
    expect(columns).toHaveLength(1);
  });
});
