import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSqlFiles } from '../shared/infrastructure/database/migrations/run-sql-files.ts';
import { testDatabaseUrl } from '../shared/infrastructure/testing/test-database-url.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { seedDirectory } from './paths.ts';
import { toSeedInstant } from './testing/to-seed-instant.ts';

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

  const countRows = async (sql: string, values: unknown[] = []): Promise<number> => {
    const { rows } = await pool.query<{ count: string }>(sql, values);
    return Number(rows[0]?.count);
  };

  const fingerprint = async (): Promise<string | undefined> => {
    const { rows } = await pool.query<{ fingerprint: string }>(`
      select md5(string_agg(
        concat_ws(',', line.sale_id, line.product_id, line.quantity, line.discount_cents,
          applied.rules), ';'
        order by line.id
      )) as fingerprint
      from sale_line as line
      left join lateral (
        select string_agg(concat(pricing_rule_id, ':', discount_cents), '+' order by rank) as rules
        from sale_line_applied_rule
        where sale_line_id = line.id
      ) as applied on true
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
    expect(volumes).toMatchObject({ categories: 12, rules: 33, sales: 60_000 });
    expect(volumes?.products).toBeGreaterThanOrEqual(1_500);
    expect(volumes?.products).toBeLessThanOrEqual(2_500);
    expect(volumes?.lines).toBeGreaterThanOrEqual(250_000);
    expect(volumes?.lines).toBeLessThanOrEqual(350_000);
  });

  it('only discounts lines with a rule in force at checkout time', async () => {
    const invalid = await countRows(`
      select count(*)
      from sale_line_applied_rule as applied
      join sale_line on sale_line.id = applied.sale_line_id
      join sale on sale.id = sale_line.sale_id
      join pricing_rule as rule on rule.id = applied.pricing_rule_id
      where rule.activated_at is null
        or sale.sold_at < greatest(rule.valid_from, rule.activated_at)
        or sale.sold_at >= least(rule.valid_until, rule.archived_at)
        or rule.segment_code <> sale.segment_code
    `);

    expect(invalid).toBe(0);
  });

  it('makes every line discount the sum of the discounts of its applied rules', async () => {
    const mismatched = await countRows(`
      select count(*)
      from sale_line as line
      left join (
        select sale_line_id, sum(discount_cents) as applied_cents
        from sale_line_applied_rule
        group by sale_line_id
      ) as applied on applied.sale_line_id = line.id
      where line.discount_cents <> coalesce(applied.applied_cents, 0)
    `);

    expect(mismatched).toBe(0);
  });

  it('stacks several rules on some lines, and leaves some active rules unused', async () => {
    const stackedLines = await countRows(
      'select count(*) from sale_line_applied_rule where rank = 2',
    );
    const unusedActiveRules = await countRows(`
      select count(*)
      from pricing_rule as rule
      where rule.status = 'active'
        and not exists (select from sale_line_applied_rule where pricing_rule_id = rule.id)
    `);

    expect(stackedLines).toBeGreaterThan(100);
    expect(unusedActiveRules).toBeGreaterThanOrEqual(1);
  });

  it('keeps the summer before the first promotion as an undiscounted reference period', async () => {
    const september = await toSeedInstant(pool, '2026-09-01 00:00');
    const discountedBeforeSeptember = await countRows(
      `
      select count(*)
      from sale_line_applied_rule as applied
      join sale_line on sale_line.id = applied.sale_line_id
      join sale on sale.id = sale_line.sale_id
      where sale.sold_at < $1
    `,
      [september],
    );
    const summerSales = await countRows('select count(*) from sale where sold_at < $1', [
      september,
    ]);

    expect(discountedBeforeSeptember).toBe(0);
    expect(summerSales).toBeGreaterThan(25_000);
  });

  it('applies time-windowed rules only inside their Europe/Paris window', async () => {
    const outsideWindow = await countRows(`
      select count(*)
      from sale_line_applied_rule as applied
      join sale_line on sale_line.id = applied.sale_line_id
      join sale on sale.id = sale_line.sale_id
      where exists (
          select from pricing_rule_time_window
          where pricing_rule_id = applied.pricing_rule_id
        )
        and not exists (
          select from pricing_rule_time_window as time_window
          where time_window.pricing_rule_id = applied.pricing_rule_id
            and time_window.iso_weekday = extract(isodow from sale.sold_at at time zone 'Europe/Paris')
            and (sale.sold_at at time zone 'Europe/Paris')::time >= time_window.starts_at
            and (sale.sold_at at time zone 'Europe/Paris')::time < time_window.ends_at
        )
    `);

    expect(outsideWindow).toBe(0);
  });

  it('never discounts with a draft, nor with a rule archived without ever running', async () => {
    const discountedByNeverActive = await countRows(`
      select count(*)
      from sale_line_applied_rule as applied
      join pricing_rule on pricing_rule.id = applied.pricing_rule_id
      where pricing_rule.activated_at is null
    `);

    expect(discountedByNeverActive).toBe(0);
  });

  it('discounts with an archived rule only while it ran, inside its validity', async () => {
    const { rows } = await pool.query<{ lines: string; first: Date; last: Date }>(`
      select count(*) as lines, min(sale.sold_at) as first, max(sale.sold_at) as last
      from sale_line_applied_rule as applied
      join pricing_rule as rule on rule.id = applied.pricing_rule_id
      join sale_line on sale_line.id = applied.sale_line_id
      join sale on sale.id = sale_line.sale_id
      where rule.name like 'Rentrée scolaire : biscuits LU%'
    `);

    expect(Number(rows[0]?.lines)).toBeGreaterThan(0);
    const activated = await toSeedInstant(pool, '2026-09-01 08:00');
    const archived = await toSeedInstant(pool, '2026-09-08 20:00');
    expect(rows[0]?.first.getTime()).toBeGreaterThanOrEqual(new Date(activated).getTime());
    expect(rows[0]?.last.getTime()).toBeLessThan(new Date(archived).getTime());
  });

  it('fills the daily report statistics from the seeded sales', async () => {
    const viewLines = await countRows('select sum(lines) as count from rule_daily_stats_mv');
    const appliedRules = await countRows('select count(*) from sale_line_applied_rule');

    expect(viewLines).toBe(appliedRules);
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

  it('refuses a pinned day of the run in the future and keeps the data loaded', async () => {
    const pinned = new Pool({
      connectionString: testDatabaseUrl(),
      options: '-c oneprice.seed_today=2999-01-01',
    });

    const seeding = runSqlFiles(pinned, seedDirectory());

    await expect(seeding).rejects.toThrow('oneprice.seed_today (2999-01-01) is after today');
    await pinned.end();
    expect(await countRows('select count(*) from sale')).toBe(60_000);
  });
});
