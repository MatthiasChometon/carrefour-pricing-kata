import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ConstraintProblems } from '../../application/http/problem-details/constraint-problems/constraint-problems.ts';
import type { ProblemDraft } from '../../application/http/problem-details/problem-document/problem-details.type.ts';
import { toProblem as mapToProblem } from '../../application/http/problem-details/to-problem/to-problem.ts';
import { createTestPool, truncateTables } from '../testing/test-pool.ts';

/** Raw SQL on purpose: shared imports no slice, not even its test builders. */
const insertCategory = (pool: Pool, code: string): Promise<unknown> =>
  pool.query('insert into category (code, label) values ($1, $2)', [code, `Category ${code}`]);

const constraints = new ConstraintProblems();
constraints.register({ category_code_uq: { detail: 'A category with this code already exists.' } });

const toProblem = (error: unknown): ProblemDraft => mapToProblem(error, constraints);

const caught = async (query: Promise<unknown>): Promise<unknown> =>
  query.then(
    () => {
      throw new Error('the statement was expected to fail');
    },
    (error: unknown) => error,
  );

describe('real PostgreSQL errors as HTTP problems', () => {
  let pool: Pool;

  beforeAll(() => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await truncateTables(pool, ['product', 'category']);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('turns a unique violation into a 409 named after the constraint', async () => {
    await insertCategory(pool, 'drinks');

    const error = await caught(insertCategory(pool, 'drinks'));

    expect(toProblem(error)).toEqual({
      status: 409,
      detail: 'A category with this code already exists.',
    });
  });

  it('turns a foreign key violation into a 422', async () => {
    const error = await caught(
      pool.query(
        `insert into product (ean, label, category_id, base_price_cents)
         values ('4006381333931', 'Orphan', 32000, 100)`,
      ),
    );

    expect(toProblem(error)).toMatchObject({ status: 422 });
  });

  it('turns a check violation into a 422', async () => {
    const error = await caught(
      pool.query("insert into category (code, label) values ('NOT VALID', 'Bad code')"),
    );

    expect(toProblem(error)).toMatchObject({ status: 422 });
  });
});
