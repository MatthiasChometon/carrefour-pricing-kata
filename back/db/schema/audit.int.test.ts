import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { insertCategory, insertProduct } from '../../catalog/testing/public.ts';
import { buildPricingRule, insertPricingRule } from '../../pricing-rule/testing/public.ts';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../testing/clear-test-data.ts';

type AuditRow = {
  action: string;
  actor: string | null;
  before: { status: string } | null;
  after: { status: string } | null;
};

describe('pricing rule audit and timestamps', () => {
  let pool: Pool;
  let ruleId: number;

  beforeAll(() => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await clearTestData(pool);
    const productId = await insertProduct(pool, await insertCategory(pool));
    ruleId = await insertPricingRule(pool, buildPricingRule(productId));
  });

  afterAll(async () => {
    await pool.end();
  });

  const readAudit = async (): Promise<AuditRow[]> => {
    const { rows } = await pool.query<AuditRow>(
      'select action, actor, before, after from audit_log where row_id = $1 order by id',
      [ruleId],
    );
    return rows;
  };

  it('records the creation without actor when none is declared', async () => {
    const audit = await readAudit();

    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'INSERT',
      actor: null,
      before: null,
      after: { status: 'draft' },
    });
  });

  it('records the actor and the before and after images of an update', async () => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query("select set_config('oneprice.actor', 'alice', true)");
      await client.query(
        "update pricing_rule set status = 'active', activated_at = now() where id = $1",
        [ruleId],
      );
      await client.query('commit');
    } finally {
      client.release();
    }

    const [, update] = await readAudit();

    expect(update).toMatchObject({
      action: 'UPDATE',
      actor: 'alice',
      before: { status: 'draft' },
      after: { status: 'active' },
    });
  });

  it('keeps the deletion history after the rule is gone', async () => {
    await pool.query('delete from pricing_rule where id = $1', [ruleId]);

    const audit = await readAudit();

    expect(audit.at(-1)).toMatchObject({
      action: 'DELETE',
      after: null,
      before: { status: 'draft' },
    });
  });

  it('bumps updated_at on every update', async () => {
    const { rows: before } = await pool.query<{ updated_at: Date }>(
      'select updated_at from pricing_rule where id = $1',
      [ruleId],
    );
    await pool.query('select pg_sleep(0.05)');

    await pool.query("update pricing_rule set name = 'Renamed' where id = $1", [ruleId]);

    const { rows: after } = await pool.query<{ updated_at: Date }>(
      'select updated_at from pricing_rule where id = $1',
      [ruleId],
    );
    expect(after[0]?.updated_at.getTime()).toBeGreaterThan(before[0]?.updated_at.getTime() ?? 0);
  });
});
