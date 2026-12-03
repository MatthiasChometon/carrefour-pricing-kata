import { readFile } from 'node:fs/promises';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';

/** The tables report keeps private (migration 0008, ADR 0026). */
const REPORT_TABLES = ['sale_line_applied_rule', 'sale_line', 'sale'];

describe('the read model pricing-rule reads', () => {
  let pool: Pool;

  beforeAll(() => {
    pool = createTestPool();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('report_rule_usage publishes the rule of each applied discount', async () => {
    const { rows } = await pool.query<{ column_name: string; udt_name: string }>(
      `select column_name, udt_name
       from information_schema.columns
       where table_schema = 'public' and table_name = 'report_rule_usage'
       order by ordinal_position`,
    );

    expect(rows.map((row) => `${row.column_name} ${row.udt_name}`)).toEqual([
      'pricing_rule_id int8',
    ]);
  });

  it('the repository reads no table of report', async () => {
    const source = await readFile(
      new URL('pg-pricing-rule-repository.ts', import.meta.url),
      'utf8',
    );

    const read = REPORT_TABLES.filter((table) =>
      new RegExp(String.raw`(from|join)\s+${table}\b`, 'i').test(source),
    );
    expect(read).toEqual([]);
  });
});
