import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../shared/infrastructure/database/migration-runner.ts';
import type { AppliedMigration } from '../shared/infrastructure/database/migration.type.ts';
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

type BeforeBackfill = {
  database: ScratchDatabase;
  directory: string;
  productId: number;
  ruleId: number;
  saleId: number;
};

/** A scratch database migrated up to 0007, with one rule and one receipt. */
const migrateUpToBackfill = async (name: string): Promise<BeforeBackfill> => {
  const database = await createScratchDatabase(name);
  const directory = await mkdtemp(join(tmpdir(), 'oneprice-backfill-'));
  await cp(migrationsDirectory(), directory, {
    recursive: true,
    filter: (source) =>
      !source.endsWith('.sql') || source < join(migrationsDirectory(), BACKFILL_MIGRATION),
  });
  await runMigrations(database.pool, directory);
  const productId = await insertProduct(database.pool, await insertCategory(database.pool));
  const ruleId = await insertPricingRule(database.pool, buildPricingRule(productId));
  const saleId = await insertSale(database.pool);
  return { database, directory, productId, ruleId, saleId };
};

const runBackfill = async ({
  database,
  directory,
}: BeforeBackfill): Promise<AppliedMigration[]> => {
  await cp(join(migrationsDirectory(), BACKFILL_MIGRATION), join(directory, BACKFILL_MIGRATION));
  return runMigrations(database.pool, directory);
};

const dropScratch = async ({ database, directory }: BeforeBackfill): Promise<void> => {
  await rm(directory, { recursive: true });
  await database.drop();
};

describe('migration 0008: one row per applied rule', () => {
  let scratch: BeforeBackfill;

  beforeEach(async () => {
    scratch = await migrateUpToBackfill('oneprice_test_backfill');
  });

  afterEach(async () => {
    await dropScratch(scratch);
  });

  it('moves the rule of every discounted line to its own row, then drops the column', async () => {
    const { database, productId, ruleId, saleId } = scratch;
    await database.pool.query(
      `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents,
                              pricing_rule_id)
       values ($1, $2, 2, 250, 50, $3), ($1, $2, 1, 250, 0, null)`,
      [saleId, productId, ruleId],
    );

    const applied = await runBackfill(scratch);

    const { rows } = await database.pool.query<AppliedRow>('select * from sale_line_applied_rule');
    const { rows: columns } = await database.pool.query(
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
    const { database, productId, ruleId, saleId } = scratch;
    await database.pool.query(
      `insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents, discount_cents,
                              pricing_rule_id)
       values ($1, $2, 1, 250, 0, $3)`,
      [saleId, productId, ruleId],
    );

    const backfill = runBackfill(scratch);

    await expect(backfill).rejects.toMatchObject({
      constraint: 'sale_line_applied_rule_discount_ck',
    });
    const { rows: tables } = await database.pool.query(
      `select from information_schema.tables where table_name = 'sale_line_applied_rule'`,
    );
    const { rows: columns } = await database.pool.query(
      `select from information_schema.columns
       where table_name = 'sale_line' and column_name = 'pricing_rule_id'`,
    );
    expect(tables).toHaveLength(0);
    expect(columns).toHaveLength(1);
  });
});
