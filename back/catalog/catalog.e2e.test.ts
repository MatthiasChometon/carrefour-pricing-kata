import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TokenIssuer } from '../auth/domain/token-issuer.ts';
import { ROLES, type Role } from '../shared/domain/role.ts';
import {
  insertCategory,
  insertProduct,
  validEan,
} from '../shared/infrastructure/testing/catalog.builder.ts';
import { createTestApp } from '../shared/infrastructure/testing/create-test-app.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { clearTestData, createTestPool } from '../shared/infrastructure/testing/test-pool.ts';

const PROBLEM_JSON = /^application\/problem\+json/;
const ROUTES = ['/products', '/categories', '/customer-segments'];

type ProductView = { id: number; label: string };

describe('catalog', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let coffeeId: number;
  let teaId: number;
  const tokens = new Map<Role, string>();

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;
  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  beforeAll(() => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await clearTestData(pool);
    const categoryId = await insertCategory(pool);
    coffeeId = await insertProduct(pool, categoryId, { ean: validEan(1), label: 'Coffee beans' });
    teaId = await insertProduct(pool, categoryId, { ean: validEan(2), label: 'Green tea' });
    app = await createTestApp();
    const issuer = app.get(TokenIssuer);
    tokens.set('pricing_manager', (await issuer.issue({ id: '7', role: 'pricing_manager' })).token);
    tokens.set('data_analyst', (await issuer.issue({ id: '8', role: 'data_analyst' })).token);
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await pool.end();
  });

  it.each(ROUTES)('answers 401 problem+json to an anonymous GET %s', async (route) => {
    const response = await request(server()).get(route);

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
  });

  describe.each(ROLES)('for a %s', (role) => {
    it.each(ROUTES)('answers 200 with a list to GET %s', async (route) => {
      const response = await request(server()).get(route).set('Authorization', as(role));

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect((response.body as unknown[]).length).toBeGreaterThan(0);
    });
  });

  it('finds products by label and by ids', async () => {
    const bySearch = await request(server())
      .get('/products')
      .query({ search: 'tea' })
      .set('Authorization', as('data_analyst'))
      .expect(200);
    const byIds = await request(server())
      .get('/products')
      .query({ ids: `${String(teaId)},${String(coffeeId)}` })
      .set('Authorization', as('pricing_manager'))
      .expect(200);

    expect((bySearch.body as ProductView[]).map((product) => product.id)).toEqual([teaId]);
    expect((byIds.body as ProductView[]).map((product) => product.id).sort()).toEqual(
      [coffeeId, teaId].sort(),
    );
  });

  it.each<[string, Record<string, string>, string]>([
    ['a non-numeric id', { ids: 'a,1' }, 'ids'],
    ['an empty id', { ids: '1,,2' }, 'ids'],
    ['a zero id', { ids: '0' }, 'ids'],
    ['a negative id', { ids: '-4' }, 'ids'],
    ['an id in exponent form', { ids: '1e3' }, 'ids'],
    ['more than 100 ids', { ids: Array.from({ length: 101 }, (_, i) => i + 1).join(',') }, 'ids'],
    ['a limit of 0', { limit: '0' }, 'limit'],
    ['a limit above 100', { limit: '101' }, 'limit'],
    ['a decimal limit', { limit: '2.5' }, 'limit'],
    ['a search over 100 characters', { search: 'x'.repeat(101) }, 'search'],
  ])('answers 400 problem+json to GET /products with %s', async (_case, query, field) => {
    const response = await request(server())
      .get('/products')
      .query(query)
      .set('Authorization', as('pricing_manager'));

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    // One entry per broken constraint, all of them on the one bad parameter.
    expect(new Set(problemOf(response).errors?.map((error) => error.field))).toEqual(
      new Set([field]),
    );
  });
});
