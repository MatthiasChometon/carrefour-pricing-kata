import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSqlFiles } from '../shared/infrastructure/database/run-sql-files.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { seedDirectory } from './paths.ts';

type Volumes = {
  categories: number;
  products: number;
  rules: number;
  sales: number;
  lines: number;
};

describe('seed', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
    await runSqlFiles(pool, seedDirectory());
  });

  afterAll(async () => {
    await pool.end();
  });

  const countRows = async (sql: string): Promise<number> => {
    const { rows } = await pool.query<{ count: string }>(sql);
    return Number(rows[0]?.count);
  };

  const fingerprint = async (): Promise<string | undefined> => {
    const { rows } = await pool.query<{ fingerprint: string }>(`
      select md5(string_agg(
        concat_ws(',', sale_id, product_id, quantity, discount_cents, pricing_rule_id), ';'
        order by id
      )) as fingerprint
      from sale_line
    `);
    return rows[0]?.fingerprint;
  };

  it('loads realistic volumes', async () => {
    const { rows } = await pool.query<Volumes>(`
      select
        (select count(*)::int from category) as categories,
        (select count(*)::int from product) as products,
        (select count(*)::int from pricing_rule) as rules,
        (select count(*)::int from sale) as sales,
        (select count(*)::int from sale_line) as lines
    `);

    const volumes = rows[0];
    expect(volumes).toMatchObject({ categories: 12, rules: 30, sales: 40_000 });
    expect(volumes?.products).toBeGreaterThanOrEqual(1_500);
    expect(volumes?.products).toBeLessThanOrEqual(2_500);
    expect(volumes?.lines).toBeGreaterThanOrEqual(150_000);
    expect(volumes?.lines).toBeLessThanOrEqual(250_000);
  });

  it('only discounts lines with an active rule that was valid at checkout time', async () => {
    const invalid = await countRows(`
      select count(*)
      from sale_line
      join sale on sale.id = sale_line.sale_id
      left join pricing_rule as rule on rule.id = sale_line.pricing_rule_id
      where (sale_line.discount_cents > 0) <> (sale_line.pricing_rule_id is not null)
        or rule.status <> 'active'
        or sale.sold_at < rule.valid_from
        or sale.sold_at >= rule.valid_until
        or rule.segment_code <> sale.segment_code
    `);

    expect(invalid).toBe(0);
  });

  it('applies time-windowed rules only inside their Europe/Paris window', async () => {
    const outsideWindow = await countRows(`
      select count(*)
      from sale_line
      join sale on sale.id = sale_line.sale_id
      where exists (
          select from pricing_rule_time_window
          where pricing_rule_id = sale_line.pricing_rule_id
        )
        and not exists (
          select from pricing_rule_time_window as time_window
          where time_window.pricing_rule_id = sale_line.pricing_rule_id
            and time_window.iso_weekday = extract(isodow from sale.sold_at at time zone 'Europe/Paris')
            and (sale.sold_at at time zone 'Europe/Paris')::time >= time_window.starts_at
            and (sale.sold_at at time zone 'Europe/Paris')::time < time_window.ends_at
        )
    `);

    expect(outsideWindow).toBe(0);
  });

  it('never discounts with a draft or archived rule', async () => {
    const discountedByInactive = await countRows(`
      select count(*)
      from sale_line
      join pricing_rule on pricing_rule.id = sale_line.pricing_rule_id
      where pricing_rule.status <> 'active'
    `);

    expect(discountedByInactive).toBe(0);
  });

  it('produces exactly the same sale lines on every run', async () => {
    const firstRun = await fingerprint();

    await runSqlFiles(pool, seedDirectory());

    expect(await fingerprint()).toBe(firstRun);
  });

  it('keeps exactly one demo account per role across re-seeds', async () => {
    await runSqlFiles(pool, seedDirectory());

    const { rows } = await pool.query<{ email: string; role: string }>(
      'select email, role from app_user order by email',
    );
    expect(rows).toEqual([
      { email: 'analyst@oneprice.example', role: 'data_analyst' },
      { email: 'manager@oneprice.example', role: 'pricing_manager' },
    ]);
  });
});
