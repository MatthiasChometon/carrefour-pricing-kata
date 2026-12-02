import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../shared/infrastructure/database/migration-runner.ts';
import {
  insertCategory,
  insertProduct,
  insertSale,
} from '../shared/infrastructure/testing/catalog.builder.ts';
import {
  buildPricingRule,
  insertPricingRule,
} from '../shared/infrastructure/testing/pricing-rule.builder.ts';
import {
  createScratchDatabase,
  type ScratchDatabase,
} from '../shared/infrastructure/testing/scratch-database.ts';
import { migrationsDirectory } from './paths.ts';

const BACKFILL_MIGRATION = '0008_sale_line_applied_rule.sql';

type AppliedRow = {
  sale_line_id: string;
  pricing_rule_id: string;
  rank: number;
  discount_cents: number;
};

describe('migration 0008: one row per applied rule', () => {
  let database: ScratchDatabase;
  let directory: string;

  beforeAll(async () => {
    database = await createScratchDatabase('oneprice_test_backfill');
    directory = await mkdtemp(join(tmpdir(), 'oneprice-backfill-'));
    await cp(migrationsDirectory(), directory, {
      recursive: true,
      filter: (source) =>
        !source.endsWith('.sql') || source < join(migrationsDirectory(), BACKFILL_MIGRATION),
    });
    await runMigrations(database.pool, directory);
  });

  afterAll(async () => {
    await rm(directory, { recursive: true });
    await database.drop();
  });

  it('moves the rule of every discounted line to its own row, then drops the column', async () => {
    const { pool } = database;
    const productId = await insertProduct(pool, await insertCategory(pool));
    const ruleId = await insertPricingRule(pool, buildPricingRule(productId));
    const saleId = await insertSale(pool);
    await pool.query(
      `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents,
                              pricing_rule_id)
       values ($1, $2, 2, 250, 50, $3), ($1, $2, 1, 250, 0, null)`,
      [saleId, productId, ruleId],
    );

    await cp(join(migrationsDirectory(), BACKFILL_MIGRATION), join(directory, BACKFILL_MIGRATION));
    const applied = await runMigrations(pool, directory);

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
});
