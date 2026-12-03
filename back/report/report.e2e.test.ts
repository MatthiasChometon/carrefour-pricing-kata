import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDirectory } from '../db/paths.ts';
import { toSeedInstant } from '../db/testing/to-seed-instant.ts';
import { issueTestToken } from '../auth/testing/public.ts';
import type { Role } from '../auth/public.ts';
import { runSqlFiles } from '../shared/infrastructure/database/migrations/run-sql-files.ts';
import { insertCategory, insertProduct, validEan } from '../catalog/testing/public.ts';
import { createTestApp } from '../testing/create-test-app.ts';
import { buildPricingRule, insertPricingRule } from '../pricing-rule/testing/public.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../testing/clear-test-data.ts';
import type {
  EffectivenessPageResponse,
  RuleDailyStatsResponse,
  RuleUpliftResponse,
  TopRulesResponse,
} from './application/report-response.type.ts';
import { insertSaleWithLines } from './testing/sales.builder.ts';

const PROBLEM_JSON = /^application\/problem\+json/;

/** November 2026 in Paris, half-open. */
const NOVEMBER = { from: '2026-11-01T00:00:00+01:00', to: '2026-12-01T00:00:00+01:00' };

/**
 * UX budget of any report period (under 200 ms feels immediate); a slow runner may raise it.
 * Whole Paris days come from the daily view and only partial days are computed live, so a week
 * and a month cost about the same (~10 ms in SQL on the seed) and share this one budget.
 */
const REPORT_BUDGET_MS = Number(process.env['REPORT_BUDGET_MS'] ?? 200);

type Query = Record<string, string | number>;

const issueTokens = async (app: NestExpressApplication): Promise<Map<Role, string>> => {
  return new Map<Role, string>([
    ['pricing_manager', await issueTestToken(app, { id: '7', role: 'pricing_manager' })],
    ['data_analyst', await issueTestToken(app, { id: '8', role: 'data_analyst' })],
  ]);
};

/** Another pricing manager, behind the same IP as the first one. */
const issueOtherManagerToken = async (app: NestExpressApplication): Promise<string> =>
  await issueTestToken(app, { id: '9', role: 'pricing_manager' });

describe('/reports', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let tokens: Map<Role, string>;
  let coffee: number;
  let tenPercent: number;
  let unused: number;

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;
  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  const get = (path: string, query: Query = {}, role: Role = 'data_analyst'): request.Test =>
    request(server()).get(path).query(query).set('Authorization', as(role));

  const refresh = (role: Role = 'pricing_manager'): request.Test =>
    request(server()).post('/reports/refresh').set('Authorization', as(role));

  beforeAll(() => {
    pool = createTestPool();
  });

  // A fresh app per test: the in-memory throttler starts empty, so no test spends another's quota.
  beforeEach(async () => {
    await clearTestData(pool);
    const drinks = await insertCategory(pool);
    coffee = await insertProduct(pool, drinks, { ean: validEan(1), basePriceCents: 450 });
    tenPercent = await insertPricingRule(
      pool,
      buildPricingRule(coffee, { name: 'Coffee -10 %', status: 'active' }),
    );
    unused = await insertPricingRule(
      pool,
      buildPricingRule(coffee, {
        name: 'Coffee -0.30 €',
        kind: 'fixed_amount',
        percentage_off: null,
        amount_off_cents: 30,
        segment_code: 'loyalty',
        status: 'active',
      }),
    );
    const coffeeLine = {
      productId: coffee,
      unitPriceCents: 450,
      applied: [{ ruleId: tenPercent, discountCents: 45 }],
    };
    await insertSaleWithLines(pool, '2026-10-15T10:00:00Z', [coffeeLine, coffeeLine]);
    await insertSaleWithLines(pool, '2026-11-10T10:00:00Z', [coffeeLine]);
    await insertSaleWithLines(pool, '2026-11-12T10:00:00Z', [{ ...coffeeLine, applied: [] }]);
    app = await createTestApp();
    tokens = await issueTokens(app);
    await refresh().expect(204);
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('GET /reports/rules/effectiveness', () => {
    it('reports each rule valid over the period, money in cents, rates to 4 decimals', async () => {
      const response = await get('/reports/rules/effectiveness', NOVEMBER).expect(200);

      expect(response.headers['cache-control']).toBe('private, no-cache');
      expect(response.headers['vary']).toMatch(/Authorization/);
      expect(response.headers['etag']).toMatch(/^W\//);
      expect(response.body as EffectivenessPageResponse).toEqual({
        period: { from: '2026-10-31T23:00:00.000Z', to: '2026-11-30T23:00:00.000Z' },
        items: [
          {
            ruleId: tenPercent,
            name: 'Coffee -10 %',
            kind: 'percentage',
            status: 'active',
            segmentCode: null,
            lines: 1,
            units: 1,
            revenueCents: 405,
            attributedRevenueCents: 405,
            discountCents: 45,
            sales: 1,
            averageBasketCents: 405,
            eligibleSales: 2,
            usageRate: 0.5,
          },
          {
            ruleId: unused,
            name: 'Coffee -0.30 €',
            kind: 'fixed_amount',
            status: 'active',
            segmentCode: 'loyalty',
            lines: 0,
            units: 0,
            revenueCents: 0,
            attributedRevenueCents: 0,
            discountCents: 0,
            sales: 0,
            averageBasketCents: null,
            eligibleSales: 0,
            usageRate: null,
          },
        ],
        page: 1,
        pageSize: 20,
        total: 2,
      });
    });

    it('filters, sorts and pages', async () => {
      const response = await get('/reports/rules/effectiveness', {
        ...NOVEMBER,
        kind: 'fixed_amount',
        sort: 'discount',
        order: 'asc',
        pageSize: 1,
      }).expect(200);

      const page = response.body as EffectivenessPageResponse;
      expect(page.items.map((rule) => rule.ruleId)).toEqual([unused]);
      expect(page).toMatchObject({ page: 1, pageSize: 1, total: 1 });
    });

    it('answers 304 to a client holding the same report', async () => {
      const first = await get('/reports/rules/effectiveness', NOVEMBER).expect(200);

      await get('/reports/rules/effectiveness', NOVEMBER)
        .set('If-None-Match', String(first.headers['etag']))
        .expect(304);
    });

    it('answers 422 unknown_segment to a segment that does not exist, like /quotes', async () => {
      const response = await get('/reports/rules/effectiveness', {
        ...NOVEMBER,
        segmentCode: 'platinum',
      }).expect(422);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response)).toMatchObject({ status: 422, code: 'unknown_segment' });
    });

    it('is open to pricing managers too', async () => {
      await get('/reports/rules/effectiveness', NOVEMBER, 'pricing_manager').expect(200);
    });
  });

  describe('GET /reports/rules/top', () => {
    it('ranks the best and the worst rules on the metric', async () => {
      const response = await get('/reports/rules/top', {
        ...NOVEMBER,
        metric: 'units',
        limit: 1,
      }).expect(200);

      const ranking = response.body as TopRulesResponse;
      expect(ranking.metric).toBe('units');
      expect(ranking.top.map((rule) => rule.ruleId)).toEqual([tenPercent]);
      expect(ranking.flop.map((rule) => rule.ruleId)).toEqual([unused]);
    });

    it('ranks on the attributed revenue unless told otherwise, so stacking earns no credit', async () => {
      // 3 coffees (1350) less 0.01 € and 0.30 € each: 1319, split 1:30 into 43 and 1276.
      await insertSaleWithLines(
        pool,
        '2026-11-20T10:00:00Z',
        [
          {
            productId: coffee,
            quantity: 3,
            unitPriceCents: 450,
            applied: [
              { ruleId: tenPercent, discountCents: 1 },
              { ruleId: unused, discountCents: 30 },
            ],
          },
        ],
        'loyalty',
      );
      await refresh().expect(204);

      const byDefault = await get('/reports/rules/top', { ...NOVEMBER, limit: 1 }).expect(200);
      const onRaw = await get('/reports/rules/top', {
        ...NOVEMBER,
        metric: 'revenue',
        limit: 1,
      }).expect(200);
      const page = await get('/reports/rules/effectiveness', {
        ...NOVEMBER,
        sort: 'attributedRevenue',
      }).expect(200);

      expect(byDefault.body as TopRulesResponse).toMatchObject({
        metric: 'attributedRevenue',
        top: [{ ruleId: unused, revenueCents: 1319, attributedRevenueCents: 1276 }],
      });
      expect((onRaw.body as TopRulesResponse).top).toMatchObject([
        { ruleId: tenPercent, revenueCents: 405 + 1319, attributedRevenueCents: 405 + 43 },
      ]);
      expect(
        (page.body as EffectivenessPageResponse).items.map((rule) => rule.attributedRevenueCents),
      ).toEqual([1276, 405 + 43]);
    });
  });

  describe('GET /reports/rules/:id/daily', () => {
    const OCTOBER_WEEK = { from: '2026-10-14', to: '2026-10-17' };

    /** `count` coffees at 10 %, the rule alone on each line. */
    const coffees = (count: number): Record<string, number> => ({
      lines: count,
      units: count,
      revenueCents: 405 * count,
      attributedRevenueCents: 405 * count,
      discountCents: 45 * count,
    });

    it('reads one entry per Paris day, zeros included, as fresh as the last refresh', async () => {
      const response = await get(`/reports/rules/${tenPercent}/daily`, OCTOBER_WEEK).expect(200);

      const stats = response.body as RuleDailyStatsResponse;
      expect(stats).toMatchObject({ ruleId: tenPercent, ...OCTOBER_WEEK });
      expect(stats.days).toEqual([
        { day: '2026-10-14', ...coffees(0) },
        { day: '2026-10-15', ...coffees(2) },
        { day: '2026-10-16', ...coffees(0) },
      ]);
      expect(Date.parse(stats.refreshedAt)).not.toBeNaN();
      expect(response.headers['cache-control']).toBe('private, no-cache');
      expect(response.headers['vary']).toMatch(/Authorization/);
    });

    it('keeps its ETag until the next refresh, then changes it', async () => {
      const path = `/reports/rules/${tenPercent}/daily`;
      const first = await get(path, OCTOBER_WEEK).expect(200);
      const etag = String(first.headers['etag']);

      await get(path, OCTOBER_WEEK).set('If-None-Match', etag).expect(304);
      const otherRange = await get(path, { from: '2026-10-14', to: '2026-10-18' }).expect(200);
      await refresh().expect(204);
      const refreshed = await get(path, OCTOBER_WEEK).set('If-None-Match', etag).expect(200);

      expect(etag).toMatch(/^W\/"[\w-]+"$/);
      expect(otherRange.headers['etag']).not.toBe(etag);
      expect(refreshed.headers['etag']).not.toBe(etag);
      expect(Date.parse((refreshed.body as RuleDailyStatsResponse).refreshedAt)).toBeGreaterThan(
        Date.parse((first.body as RuleDailyStatsResponse).refreshedAt),
      );
    });
  });

  describe('GET /reports/rules/:id/uplift', () => {
    it('compares the targeted revenue with a reference period of the same length', async () => {
      const response = await get(`/reports/rules/${tenPercent}/uplift`, {
        from: '2026-11-01T00:00:00Z',
        to: '2026-11-21T00:00:00Z',
        referenceFrom: '2026-10-01T00:00:00Z',
        referenceTo: '2026-10-21T00:00:00Z',
      }).expect(200);

      expect(response.body as RuleUpliftResponse).toEqual({
        ruleId: tenPercent,
        period: { from: '2026-11-01T00:00:00.000Z', to: '2026-11-21T00:00:00.000Z' },
        reference: { from: '2026-10-01T00:00:00.000Z', to: '2026-10-21T00:00:00.000Z' },
        periodRevenueCents: 405 + 450,
        referenceRevenueCents: 810,
        upliftRate: 0.0556,
      });
    });

    it('defaults to the period of the same Paris calendar length just before', async () => {
      const response = await get(`/reports/rules/${tenPercent}/uplift`, {
        from: '2026-11-01T00:00:00Z',
        to: '2026-11-21T00:00:00Z',
      }).expect(200);

      // 20 days before 1 November 01:00 in Paris (UTC+1) is 12 October 01:00 (UTC+2).
      expect(response.body as RuleUpliftResponse).toMatchObject({
        reference: { from: '2026-10-11T23:00:00.000Z', to: '2026-11-01T00:00:00.000Z' },
        referenceRevenueCents: 810,
      });
    });

    it('has no rate when nothing sold in the reference period', async () => {
      const response = await get(`/reports/rules/${tenPercent}/uplift`, {
        from: '2026-09-01T00:00:00Z',
        to: '2026-09-02T00:00:00Z',
      }).expect(200);

      expect(response.body as RuleUpliftResponse).toMatchObject({
        referenceRevenueCents: 0,
        upliftRate: null,
      });
    });
  });

  describe('POST /reports/refresh', () => {
    it('refreshes for a pricing manager, at most twice a minute', async () => {
      // The beforeEach already spent one refresh of this app.
      await refresh().expect(204);
      const throttled = await refresh().expect(429);

      expect(throttled.headers['content-type']).toMatch(PROBLEM_JSON);
    });

    it('counts the refreshes per user, not per IP', async () => {
      const other = await issueOtherManagerToken(app);
      const refreshAs = (token: string): request.Test =>
        request(server()).post('/reports/refresh').set('Authorization', `Bearer ${token}`);

      // The first manager spent one refresh in the beforeEach, from the same IP.
      await refresh().expect(204);
      await refreshAs(other).expect(204);
      await refreshAs(other).expect(204);
      const throttled = await refreshAs(other).expect(429);
      await refresh().expect(429);

      expect(Number(throttled.headers['retry-after'])).toBeGreaterThan(0);
    });

    it('answers 403 to a data analyst', async () => {
      const response = await refresh('data_analyst').expect(403);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });
  });

  describe('errors', () => {
    it.each([
      '/reports/rules/effectiveness',
      '/reports/rules/top',
      '/reports/rules/1/daily',
      '/reports/rules/1/uplift',
    ])('answers 401 to %s without a token', async (path) => {
      const response = await request(server()).get(path).expect(401);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });

    it('answers 401 to a refresh without a token', async () => {
      await request(server()).post('/reports/refresh').expect(401);
    });

    it.each([
      ['a date that is not an instant', '/reports/rules/effectiveness', { from: 'yesterday' }],
      ['a bad sort', '/reports/rules/effectiveness', { sort: 'name' }],
      ['a bad order', '/reports/rules/effectiveness', { order: 'up' }],
      ['a page size over 100', '/reports/rules/effectiveness', { pageSize: 101 }],
      ['a limit of 0', '/reports/rules/top', { limit: 0 }],
      ['a limit over 50', '/reports/rules/top', { limit: 51 }],
      ['a bad metric', '/reports/rules/top', { metric: 'margin' }],
      ['a day that does not exist', '/reports/rules/1/daily', { from: '2026-02-30' }],
      ['an instant for a day', '/reports/rules/1/daily', { from: '2026-11-01T00:00:00Z' }],
    ])('answers 400 to %s', async (_case, path, query) => {
      const response = await get(path, query).expect(400);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).status).toBe(400);
    });

    it.each([
      ['from after to', '/reports/rules/effectiveness', { from: NOVEMBER.to, to: NOVEMBER.from }],
      ['an empty period', '/reports/rules/top', { from: NOVEMBER.from, to: NOVEMBER.from }],
      [
        'a period over 366 days',
        '/reports/rules/effectiveness',
        { from: '2025-01-01T00:00:00Z', to: '2026-01-03T00:00:00Z' },
      ],
      [
        'days in the wrong order',
        '/reports/rules/1/daily',
        { from: '2026-11-02', to: '2026-11-01' },
      ],
      ['over 366 days', '/reports/rules/1/daily', { from: '2025-01-01', to: '2026-01-03' }],
      [
        'a reference given by one bound',
        '/reports/rules/1/uplift',
        { referenceFrom: '2026-10-01T00:00:00Z' },
      ],
      [
        'a reference of another length',
        '/reports/rules/1/uplift',
        { ...NOVEMBER, referenceFrom: '2026-10-01T00:00:00Z', referenceTo: '2026-10-02T00:00:00Z' },
      ],
      [
        'a reference overlapping the period',
        '/reports/rules/1/uplift',
        {
          ...NOVEMBER,
          referenceFrom: '2026-11-15T00:00:00+01:00',
          referenceTo: '2026-12-15T00:00:00+01:00',
        },
      ],
    ])('answers 400 invalid_report_period to %s', async (_case, path, query) => {
      const response = await get(path, query).expect(400);

      expect(problemOf(response)).toMatchObject({ status: 400, code: 'invalid_report_period' });
    });

    it('explains that a reference month must span the same number of Paris days', async () => {
      const response = await get('/reports/rules/1/uplift', {
        ...NOVEMBER,
        referenceFrom: '2026-10-01T00:00:00+02:00',
        referenceTo: NOVEMBER.from,
      }).expect(400);

      expect(problemOf(response).detail).toContain('same number of Paris days');
    });

    it.each(['daily', 'uplift'])(
      'answers 404 to the %s report of an unknown rule',
      async (report) => {
        const response = await get(`/reports/rules/999999/${report}`).expect(404);

        expect(problemOf(response)).toMatchObject({ status: 404, code: 'pricing_rule_not_found' });
      },
    );

    it('answers 400 to an id that is not one', async () => {
      await get('/reports/rules/abc/daily').expect(400);
    });
  });
});

describe('/reports on the seeded database', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let token: string;

  beforeAll(async () => {
    pool = createTestPool();
    await runSqlFiles(pool, seedDirectory());
    app = await createTestApp();
    token = (await issueTokens(app)).get('data_analyst') ?? '';
  });

  /** A half-open period of the loaded seed, named in Paris wall-clock time as the seed is written. */
  const seededPeriod = async (from: string, to: string): Promise<Query> => ({
    from: await toSeedInstant(pool, from),
    to: await toSeedInstant(pool, to),
  });

  afterAll(async () => {
    await app.close();
    await clearTestData(pool);
    await pool.end();
  });

  it('never ranks a draft, such as the seeded Black Friday rule awaiting approval', async () => {
    const { rows } = await pool.query<{ id: string }>(
      "select id from pricing_rule_reported where name like 'Black Friday%' and status = 'draft'",
    );
    const blackFriday = Number(rows[0]?.id);

    const response = await request(app.getHttpServer())
      .get('/reports/rules/top')
      .query({
        ...(await seededPeriod('2026-11-01 00:00', '2026-12-01 00:00')),
        metric: 'usage',
        limit: 50,
      })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const ranking = response.body as TopRulesResponse;
    expect(blackFriday).toBeGreaterThan(0);
    expect(ranking.flop.length).toBeGreaterThan(0);
    expect([...ranking.top, ...ranking.flop].map((rule) => rule.ruleId)).not.toContain(blackFriday);
  });

  it('counts a seeded rule eligible only while it really ran, and leaves out the rules archived from draft', async () => {
    const september = await seededPeriod('2026-09-01 00:00', '2026-10-01 00:00');
    const { rows } = await pool.query<{ id: string; ran: string }>(
      `select rule.id,
         (select count(*) from sale
          where sale.sold_at >= rule.activated_at and sale.sold_at < rule.archived_at) as ran
       from pricing_rule_reported as rule
       where rule.name like 'Rentrée scolaire%'`,
    );
    const { rows: neverRan } = await pool.query<{ id: string }>(
      "select id from pricing_rule_reported where status = 'archived' and activated_at is null",
    );
    const lu = Number(rows[0]?.id);

    const response = await request(app.getHttpServer())
      .get('/reports/rules/effectiveness')
      .query({ ...september, pageSize: 100 })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const { items } = response.body as EffectivenessPageResponse;
    const luFigures = items.find((rule) => rule.ruleId === lu);
    expect(neverRan.length).toBe(2);
    expect(luFigures?.lines).toBeGreaterThan(0);
    // Activated on 1 September at 08:00, archived on the 8th at 20:00, Paris time.
    expect(luFigures?.eligibleSales).toBe(Number(rows[0]?.ran));
    const ranked = items.map((rule) => rule.ruleId);
    for (const { id } of neverRan) {
      expect(ranked).not.toContain(Number(id));
    }
  });

  it.each([
    ['a week', '2026-11-02 00:00', '2026-11-09 00:00', REPORT_BUDGET_MS],
    ['a month', '2026-11-01 00:00', '2026-12-01 00:00', REPORT_BUDGET_MS],
  ])(
    'answers the effectiveness of %s within its budget (median of 10 warm calls)',
    async (_period, from, to, budgetMs) => {
      const period = await seededPeriod(from, to);
      const call = (): request.Test =>
        request(app.getHttpServer())
          .get('/reports/rules/effectiveness')
          .query(period)
          .set('Authorization', `Bearer ${token}`)
          .expect(200);

      for (let warmUp = 0; warmUp < 2; warmUp++) {
        await call();
      }
      const durations: number[] = [];
      for (let attempt = 0; attempt < 10; attempt++) {
        const started = performance.now();
        await call();
        durations.push(performance.now() - started);
      }

      const sorted = [...durations].sort((left, right) => left - right);
      const median = ((sorted[4] ?? 0) + (sorted[5] ?? 0)) / 2;
      expect(median).toBeLessThan(budgetMs);
    },
  );
});
