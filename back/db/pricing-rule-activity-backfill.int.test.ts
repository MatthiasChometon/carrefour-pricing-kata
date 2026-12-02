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

type Activity = { activated_at: Date | null; archived_at: Date | null };

const ACTIVATED = new Date('2026-09-02T08:00:00Z');
const ARCHIVED = new Date('2026-09-20T18:00:00Z');
const CREATED = new Date('2026-08-20T07:00:00Z');
const UPDATED = new Date('2026-09-30T16:00:00Z');

describe('migration 0010: when each rule was really in force', () => {
  let scratch: MigratedBefore;
  let pool: Pool;
  let productId: number;

  /** A rule created as a draft, then moved through the statuses, each audited at its instant. */
  const ruleThrough = async (statuses: { status: string; at: Date }[]): Promise<number> => {
    const id = await insertPricingRule(pool, buildPricingRule(productId));
    for (const { status, at } of statuses) {
      await pool.query(`update pricing_rule set status = $2::pricing_rule_status where id = $1`, [
        id,
        status,
      ]);
      await pool.query(
        `update audit_log set occurred_at = $2
         where id = (select max(id) from audit_log where table_name = 'pricing_rule')
           and row_id = $1`,
        [id, at],
      );
    }
    await pool.query('alter table pricing_rule disable trigger pricing_rule_touch_updated_at_trg');
    await pool.query('update pricing_rule set created_at = $2, updated_at = $3 where id = $1', [
      id,
      CREATED,
      UPDATED,
    ]);
    await pool.query('alter table pricing_rule enable trigger pricing_rule_touch_updated_at_trg');
    return id;
  };

  const forgetAudit = async (id: number): Promise<void> => {
    await pool.query(`delete from audit_log where table_name = 'pricing_rule' and row_id = $1`, [
      id,
    ]);
  };

  const applyToSomeLine = async (id: number): Promise<void> => {
    await pool.query(
      `with line as (
         insert into sale_line (sale_id, product_id, quantity, unit_base_price_cents,
                                discount_cents)
         values ($1, $2, 1, 250, 25) returning id
       )
       insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
       select line.id, $3, 1, 25 from line`,
      [await insertSale(pool), productId, id],
    );
  };

  const activityOf = async (id: number): Promise<Activity | undefined> => {
    const { rows } = await pool.query<Activity>(
      'select activated_at, archived_at from pricing_rule where id = $1',
      [id],
    );
    return rows[0];
  };

  beforeEach(async () => {
    scratch = await migrateBefore(
      scratchDatabaseName('activity'),
      '0010_pricing_rule_activity.sql',
    );
    pool = scratch.database.pool;
    productId = await insertProduct(pool, await insertCategory(pool));
  });

  afterEach(async () => {
    await scratch.drop();
  });

  it('reads the activation and the archiving from the audit trail', async () => {
    const draft = await ruleThrough([]);
    const active = await ruleThrough([{ status: 'active', at: ACTIVATED }]);
    const ran = await ruleThrough([
      { status: 'active', at: ACTIVATED },
      { status: 'archived', at: ARCHIVED },
    ]);
    const neverRan = await ruleThrough([{ status: 'archived', at: ARCHIVED }]);

    await scratch.runMigrationUnderTest();

    expect(await activityOf(draft)).toEqual({ activated_at: null, archived_at: null });
    expect(await activityOf(active)).toEqual({ activated_at: ACTIVATED, archived_at: null });
    expect(await activityOf(ran)).toEqual({ activated_at: ACTIVATED, archived_at: ARCHIVED });
    expect(await activityOf(neverRan)).toEqual({ activated_at: null, archived_at: ARCHIVED });
  });

  it('falls back on created_at and updated_at when the audit trail has no row', async () => {
    const active = await ruleThrough([{ status: 'active', at: ACTIVATED }]);
    const ranUnaudited = await ruleThrough([
      { status: 'active', at: ACTIVATED },
      { status: 'archived', at: ARCHIVED },
    ]);
    const neverAppliedUnaudited = await ruleThrough([{ status: 'archived', at: ARCHIVED }]);
    for (const id of [active, ranUnaudited, neverAppliedUnaudited]) {
      await forgetAudit(id);
    }
    await applyToSomeLine(ranUnaudited);

    await scratch.runMigrationUnderTest();

    expect(await activityOf(active)).toEqual({ activated_at: CREATED, archived_at: null });
    expect(await activityOf(ranUnaudited)).toEqual({
      activated_at: CREATED,
      archived_at: UPDATED,
    });
    expect(await activityOf(neverAppliedUnaudited)).toEqual({
      activated_at: null,
      archived_at: UPDATED,
    });
  });

  it('neither audits the backfill nor touches updated_at', async () => {
    const active = await ruleThrough([{ status: 'active', at: ACTIVATED }]);
    const { rows: before } = await pool.query('select count(*) from audit_log');

    await scratch.runMigrationUnderTest();

    const { rows: after } = await pool.query('select count(*) from audit_log');
    const { rows } = await pool.query('select updated_at from pricing_rule where id = $1', [
      active,
    ]);
    expect(after).toEqual(before);
    expect(rows).toEqual([{ updated_at: UPDATED }]);
  });

  it('then rejects an active rule without activation and a draft with one', async () => {
    const draft = await ruleThrough([]);
    const active = await ruleThrough([{ status: 'active', at: ACTIVATED }]);
    await scratch.runMigrationUnderTest();

    const clearActivation = pool.query(
      'update pricing_rule set activated_at = null where id = $1',
      [active],
    );
    const activateDraft = pool.query('update pricing_rule set activated_at = now() where id = $1', [
      draft,
    ]);

    await expect(clearActivation).rejects.toMatchObject({ constraint: 'pricing_rule_activity_ck' });
    await expect(activateDraft).rejects.toMatchObject({ constraint: 'pricing_rule_activity_ck' });
  });
});
