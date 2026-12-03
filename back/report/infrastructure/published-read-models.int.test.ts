import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';

/** The tables pricing-rule and catalog keep private (ADR 0023, ADR 0026). */
const PRIVATE_TABLES = ['pricing_rule', 'pricing_rule_time_window', 'product', 'customer_segment'];

/** The SQL functions of the reports (migrations 0009 to 0012, redefined by 0014 and 0016). */
const REPORT_FUNCTIONS = [
  'refresh_rule_daily_stats',
  'rule_activity',
  'rule_effectiveness',
  'rule_effectiveness_live',
  'rule_effectiveness_summed',
  'rule_uplift',
];

/**
 * The views of the reports. rule_daily_stats_mv reads only through rule_activity, a function
 * checked above, so pg_depend lists no relation for it.
 */
const REPORT_VIEWS = ['pricing_rule_effectiveness_v', 'rule_daily_stats_mv'];

describe('the read models report reads', () => {
  let pool: Pool;

  beforeAll(() => {
    pool = createTestPool();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('pricing_rule_reported publishes exactly the rule columns report reads, with their types', async () => {
    const { rows } = await pool.query<{ column_name: string; udt_name: string }>(
      `select column_name, udt_name
       from information_schema.columns
       where table_schema = 'public' and table_name = 'pricing_rule_reported'
       order by ordinal_position`,
    );

    expect(rows.map((row) => `${row.column_name} ${row.udt_name}`)).toEqual([
      'id int8',
      'name text',
      'kind pricing_rule_kind',
      'status pricing_rule_status',
      'segment_code text',
      'product_id int8',
      'category_id int2',
      'valid_from timestamptz',
      'valid_until timestamptz',
      'activated_at timestamptz',
      'archived_at timestamptz',
    ]);
  });

  it('no report function reads a private table of another slice', async () => {
    const { rows } = await pool.query<{ proname: string }>(
      `select proname
       from pg_proc
       where pronamespace = 'public'::regnamespace
         and proname = any($1)
         and prosrc ~* ('(from|join)\\s+(public\\.)?(' || array_to_string($2::text[], '|') || ')\\M')
       order by proname`,
      [REPORT_FUNCTIONS, PRIVATE_TABLES],
    );
    const { rows: found } = await pool.query<{ proname: string }>(
      'select proname from pg_proc where proname = any($1)',
      [REPORT_FUNCTIONS],
    );

    expect(rows).toEqual([]);
    expect(new Set(found.map((row) => row.proname))).toEqual(new Set(REPORT_FUNCTIONS));
  });

  it('no report view reads a private table of another slice', async () => {
    const { rows } = await pool.query<{ relname: string }>(
      `select distinct read.relname
       from pg_rewrite as rewrite
       join pg_depend as dependency on dependency.objid = rewrite.oid
       join pg_class as read on read.oid = dependency.refobjid
       where rewrite.ev_class = any($1::regclass[]) and read.oid <> rewrite.ev_class
       order by read.relname`,
      [REPORT_VIEWS],
    );

    const read = rows.map((row) => row.relname);

    expect(read).toContain('pricing_rule_reported');
    expect(read.filter((name) => PRIVATE_TABLES.includes(name))).toEqual([]);
  });
});
