import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { issueTestToken } from '../auth/testing/public.ts';
import type { Role } from '../auth/public.ts';
import { insertCategory, insertProduct, insertSale, validEan } from '../catalog/testing/public.ts';
import { createTestApp } from '../testing/create-test-app.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../testing/clear-test-data.ts';
import { readPricingRuleAudit } from './testing/audit-log.reader.ts';
import { insertSaleLineUsingRule } from './testing/sale-line.builder.ts';

const PROBLEM_JSON = /^application\/problem\+json/;
const MANAGER_ID = '7';
const ANALYST_ID = '8';
const OTHER_MANAGER_ID = '9';

type RuleBody = Record<string, unknown>;
type RuleView = { id: number; version: number; status: string } & Record<string, unknown>;

/** What GET shows but a PATCH does not take. */
const READ_ONLY = ['id', 'status', 'createdAt', 'updatedAt', 'shadowing'];

describe('/pricing-rules', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let productId: number;
  let categoryId: number;
  const tokens = new Map<Role, string>();
  let otherManagerToken: string;

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;
  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  const percentageRule = (overrides: RuleBody = {}): RuleBody => ({
    kind: 'percentage',
    name: 'Coffee -10 %',
    percentageOff: 10,
    productId,
    validFrom: '2026-10-01T00:00:00+02:00',
    ...overrides,
  });

  const create = async (body: RuleBody = percentageRule()): Promise<RuleView> => {
    const response = await request(server())
      .post('/pricing-rules')
      .set('Authorization', as('pricing_manager'))
      .send(body)
      .expect(201);
    return response.body as RuleView;
  };

  const currentVersion = async (id: number): Promise<number> => {
    const response = await request(server())
      .get(`/pricing-rules/${String(id)}`)
      .set('Authorization', as('pricing_manager'))
      .expect(200);
    return (response.body as RuleView).version;
  };

  /** Activates or archives the rule, at the version given or else the one it is at now. */
  const transition = async (
    id: number,
    action: 'activate' | 'archive',
    version?: number,
  ): Promise<request.Response> =>
    request(server())
      .post(`/pricing-rules/${String(id)}/${action}`)
      .set('Authorization', as('pricing_manager'))
      .send({ version: version ?? (await currentVersion(id)) });

  /** Moves the end of an active rule into the past, as time passing would. */
  const endInThePast = async (id: number, validUntil: string): Promise<void> => {
    await pool.query(
      `update pricing_rule set valid_until = $2, valid_from = $2::timestamptz - interval '1 month'
       where id = $1`,
      [id, validUntil],
    );
  };

  beforeAll(() => {
    pool = createTestPool();
  });

  // A fresh app per test: the in-memory throttler starts empty, so no test spends another's quota.
  beforeEach(async () => {
    await clearTestData(pool);
    categoryId = await insertCategory(pool);
    productId = await insertProduct(pool, categoryId);
    app = await createTestApp();
    tokens.set(
      'pricing_manager',
      await issueTestToken(app, { id: MANAGER_ID, role: 'pricing_manager' }),
    );
    tokens.set('data_analyst', await issueTestToken(app, { id: ANALYST_ID, role: 'data_analyst' }));
    otherManagerToken = await issueTestToken(app, {
      id: OTHER_MANAGER_ID,
      role: 'pricing_manager',
    });
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('CRUD happy path', () => {
    it('creates a draft at version 1 and points to it with Location', async () => {
      const response = await request(server())
        .post('/pricing-rules')
        .set('Authorization', as('pricing_manager'))
        .send(
          percentageRule({
            description: 'Loyalty week',
            segmentCode: 'loyalty',
            validUntil: '2026-11-01T00:00:00+01:00',
            priority: 50,
            stackable: true,
            timeWindows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
          }),
        )
        .expect(201);

      const rule = response.body as RuleView;
      expect(response.headers.location).toBe(`/pricing-rules/${String(rule.id)}`);
      expect(rule).toEqual({
        id: rule.id,
        kind: 'percentage',
        name: 'Coffee -10 %',
        description: 'Loyalty week',
        percentageOff: 10,
        productId,
        categoryId: null,
        segmentCode: 'loyalty',
        validFrom: '2026-09-30T22:00:00.000Z',
        validUntil: '2026-10-31T23:00:00.000Z',
        priority: 50,
        stackable: true,
        status: 'draft',
        version: 1,
        timeWindows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }],
        createdAt: expect.any(String) as unknown,
        updatedAt: expect.any(String) as unknown,
      });
    });

    it.each<[string, RuleBody]>([
      ['a fixed amount', { kind: 'fixed_amount', amountOffCents: 150 }],
      ['a buy X get Y', { kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1 }],
    ])('creates %s with only the fields of its kind', async (_case, discount) => {
      const rule = await create({ ...percentageRule(), percentageOff: undefined, ...discount });

      expect(rule).toMatchObject(discount);
      expect(rule).not.toHaveProperty('percentageOff');
    });

    it('reads a rule back, for both roles', async () => {
      const created = await create();

      for (const role of ['pricing_manager', 'data_analyst'] as const) {
        const response = await request(server())
          .get(`/pricing-rules/${String(created.id)}`)
          .set('Authorization', as(role))
          .expect(200);
        expect(response.body).toEqual({
          ...created,
          shadowing: { fullyShadowed: false, shadowedBy: [] },
        });
      }
    });

    it('patches only the given fields, bumps the version and replaces the windows', async () => {
      const created = await create(
        percentageRule({ timeWindows: [{ isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' }] }),
      );

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, priority: 80, segmentCode: 'pass', timeWindows: [] })
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Coffee -10 %',
        percentageOff: 10,
        priority: 80,
        segmentCode: 'pass',
        timeWindows: [],
        version: 2,
      });
    });

    it('replaces the discount when the patch names a kind, and clears nullable fields with null', async () => {
      const created = await create(percentageRule({ description: 'Old', segmentCode: 'loyalty' }));

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({
          version: 1,
          kind: 'fixed_amount',
          amountOffCents: 99,
          description: null,
          segmentCode: null,
        })
        .expect(200);

      expect(response.body).toMatchObject({
        kind: 'fixed_amount',
        amountOffCents: 99,
        description: null,
        segmentCode: null,
      });
      expect(response.body).not.toHaveProperty('percentageOff');
    });

    it('retargets a rule from a product to a category', async () => {
      const created = await create();

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, categoryId })
        .expect(200);

      expect(response.body).toMatchObject({ productId: null, categoryId });
    });
  });

  describe('lifecycle transitions', () => {
    it('activates a draft, then archives it, bumping the version each time', async () => {
      const created = await create();

      const active = await transition(created.id, 'activate');
      const archived = await transition(created.id, 'archive');

      expect(active.status).toBe(200);
      expect(active.body).toMatchObject({ status: 'active', version: 2 });
      expect(archived.status).toBe(200);
      expect(archived.body).toMatchObject({ status: 'archived', version: 3 });
    });

    it('archives a draft directly', async () => {
      const created = await create();

      const archived = await transition(created.id, 'archive');

      expect(archived.body).toMatchObject({ status: 'archived' });
    });

    it.each<[string, ('activate' | 'archive')[], 'activate' | 'archive']>([
      ['activate an active rule', ['activate'], 'activate'],
      ['activate an archived rule', ['archive'], 'activate'],
      ['archive an archived rule', ['archive'], 'archive'],
    ])('refuses to %s with 409', async (_case, before, action) => {
      const created = await create();
      for (const step of before) {
        await transition(created.id, step);
      }

      const response = await transition(created.id, action);

      expect(response.status).toBe(409);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).code).toBe('invalid_status_transition');
    });

    it.each<'activate' | 'archive'>(['activate', 'archive'])(
      'answers 409 stale_version to %s based on an older version',
      async (action) => {
        const created = await create();
        await request(server())
          .patch(`/pricing-rules/${String(created.id)}`)
          .set('Authorization', as('pricing_manager'))
          .send({ version: 1, priority: 3 })
          .expect(200);

        const response = await transition(created.id, action, 1);

        expect(response.status).toBe(409);
        expect(problemOf(response).code).toBe('stale_version');
      },
    );

    it.each<[string, RuleBody]>([
      ['no version', {}],
      ['a version of 0', { version: 0 }],
      ['an unknown field', { version: 1, status: 'active' }],
    ])('answers 400 to a transition with %s', async (_case, body) => {
      const created = await create();

      const response = await request(server())
        .post(`/pricing-rules/${String(created.id)}/activate`)
        .set('Authorization', as('pricing_manager'))
        .send(body);

      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });

    it('answers 422 pricing_rule_expired to activating a rule whose validity ended', async () => {
      const created = await create(
        percentageRule({ validFrom: '2020-01-01T00:00:00Z', validUntil: '2020-02-01T00:00:00Z' }),
      );

      const response = await transition(created.id, 'activate');

      expect(response.status).toBe(422);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).code).toBe('pricing_rule_expired');
      expect(await currentVersion(created.id)).toBe(1);
    });

    it('refuses to patch an archived rule', async () => {
      const created = await create();
      await transition(created.id, 'archive');

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 2, priority: 1 });

      expect(response.status).toBe(409);
      expect(problemOf(response).code).toBe('archived_rule_immutable');
    });

    it.each<[string, string | undefined]>([
      ['in force', undefined],
      ['already past its end', '2020-02-01T00:00:00Z'],
    ])(
      'accepts an active rule %s echoed whole from GET with only its name changed',
      async (_case, pastEnd) => {
        const created = await create(
          percentageRule({
            validFrom: '2020-01-01T00:00:00Z',
            validUntil: '2099-01-01T00:00:00Z',
            timeWindows: [
              { isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' },
              { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' },
            ],
          }),
        );
        expect((await transition(created.id, 'activate')).status).toBe(200);
        if (pastEnd !== undefined) {
          await endInThePast(created.id, pastEnd);
        }
        const read = await request(server())
          .get(`/pricing-rules/${String(created.id)}`)
          .set('Authorization', as('pricing_manager'))
          .expect(200);
        const echo = Object.fromEntries(
          Object.entries(read.body as RuleView).filter(([field]) => !READ_ONLY.includes(field)),
        );

        const response = await request(server())
          .patch(`/pricing-rules/${String(created.id)}`)
          .set('Authorization', as('pricing_manager'))
          .send({
            ...echo,
            timeWindows: [...(echo.timeWindows as unknown[])].reverse(),
            name: 'Renamed',
          });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ status: 'active', name: 'Renamed', version: 3 });
      },
    );

    it('lets an active rule change its name, description, priority and end of validity', async () => {
      const created = await create();
      await transition(created.id, 'activate');

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({
          version: 2,
          name: 'Renamed',
          description: 'Extended',
          priority: 70,
          validUntil: '2099-01-01T00:00:00Z',
        })
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'active',
        name: 'Renamed',
        description: 'Extended',
        priority: 70,
        validUntil: '2099-01-01T00:00:00.000Z',
        version: 3,
      });
    });

    it.each<[string, RuleBody]>([
      ['discount', { kind: 'percentage', percentageOff: 20 }],
      ['target', { categoryId: 1 }],
      ['validFrom', { validFrom: '2026-10-02T00:00:00Z' }],
      ['timeWindows', { timeWindows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }] }],
    ])(
      'answers 409 pricing_rule_frozen to a change of the %s of an active rule',
      async (_field, change) => {
        const created = await create();
        await transition(created.id, 'activate');

        const response = await request(server())
          .patch(`/pricing-rules/${String(created.id)}`)
          .set('Authorization', as('pricing_manager'))
          .send({ version: 2, ...change });

        expect(response.status).toBe(409);
        expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
        expect(problemOf(response).code).toBe('pricing_rule_frozen');
        expect(problemOf(response).detail).toMatch(/Archive it and create a new rule/);
      },
    );

    it('answers 409 pricing_rule_frozen, not 422, to an invalid value of a frozen field', async () => {
      const created = await create();
      await transition(created.id, 'activate');

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({
          version: 2,
          timeWindows: [
            { isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' },
            { isoWeekday: 1, startsAt: '09:00', endsAt: '11:00' },
          ],
        });

      expect(response.status).toBe(409);
      expect(problemOf(response).code).toBe('pricing_rule_frozen');
    });

    it('answers 422 to moving the end of validity of an active rule into the past', async () => {
      const created = await create();
      await transition(created.id, 'activate');

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 2, validUntil: '2026-10-02T00:00:00Z' });

      expect(response.status).toBe(422);
      expect(problemOf(response).code).toBe('validity_end_past');
    });
  });

  describe('optimistic concurrency', () => {
    it('keeps the version of a rule patched with the values it already has', async () => {
      const created = await create();

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, name: created.name, priority: created.priority });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ version: 1, updatedAt: created.updatedAt });
    });

    it('answers 409 stale_version to a patch based on an older version', async () => {
      const created = await create();
      await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, name: 'First writer' })
        .expect(200);

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, name: 'Second writer' });

      expect(response.status).toBe(409);
      expect(problemOf(response)).toMatchObject({ code: 'stale_version', status: 409 });
    });

    // Which check stops the loser (the read in the use case or the version guard in the UPDATE)
    // depends on timing; the guard itself is proven by the repository integration test.
    it('never lets two simultaneous patches of the same version both succeed', async () => {
      const created = await create();
      const patch = (name: string): request.Test =>
        request(server())
          .patch(`/pricing-rules/${String(created.id)}`)
          .set('Authorization', as('pricing_manager'))
          .send({ version: 1, name });

      const statuses = (await Promise.all([patch('A'), patch('B')])).map(
        (response) => response.status,
      );

      expect(statuses.sort()).toEqual([200, 409]);
      expect(await currentVersion(created.id)).toBe(2);
    });
  });

  describe('delete', () => {
    it('hard-deletes an unused draft', async () => {
      const created = await create();

      await request(server())
        .delete(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .expect(204);

      await request(server())
        .get(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .expect(404);
    });

    it.each<[string, ('activate' | 'archive')[]]>([
      ['an active rule', ['activate']],
      ['an archived rule', ['archive']],
    ])('refuses to delete %s and says to archive instead', async (_case, before) => {
      const created = await create();
      for (const step of before) {
        await transition(created.id, step);
      }

      const response = await request(server())
        .delete(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'));

      expect(response.status).toBe(409);
      expect(problemOf(response).code).toBe('pricing_rule_not_deletable');
      expect(problemOf(response).detail).toMatch(/archive/i);
    });

    it('refuses to delete a draft a sale already applied', async () => {
      const created = await create();
      const saleId = await insertSale(pool);
      await insertSaleLineUsingRule(pool, { saleId, productId, ruleId: created.id });

      const response = await request(server())
        .delete(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'));

      expect(response.status).toBe(409);
      expect(problemOf(response).code).toBe('pricing_rule_not_deletable');
    });
  });

  describe('list', () => {
    it('pages by priority then id, with the total', async () => {
      const low = await create(percentageRule({ priority: 1 }));
      const highA = await create(percentageRule({ priority: 90 }));
      const highB = await create(percentageRule({ priority: 90 }));

      const first = await request(server())
        .get('/pricing-rules?pageSize=2')
        .set('Authorization', as('data_analyst'))
        .expect(200);
      const second = await request(server())
        .get('/pricing-rules?page=2&pageSize=2')
        .set('Authorization', as('data_analyst'))
        .expect(200);

      const ids = (body: unknown): number[] =>
        (body as { items: RuleView[] }).items.map((rule) => rule.id);
      expect(ids(first.body)).toEqual([highA.id, highB.id]);
      expect(first.body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
      expect(ids(second.body)).toEqual([low.id]);
    });

    it('defaults to page 1 of 20', async () => {
      const response = await request(server())
        .get('/pricing-rules')
        .set('Authorization', as('pricing_manager'))
        .expect(200);

      expect(response.body).toEqual({ items: [], page: 1, pageSize: 20, total: 0 });
    });

    it.each<[string, string]>([
      ['sort=foo', 'sort'],
      ['order=sideways', 'order'],
      ['sort=id', 'sort'],
    ])('answers 400 problem+json to %s', async (query, field) => {
      const response = await request(server())
        .get(`/pricing-rules?${query}`)
        .set('Authorization', as('data_analyst'));

      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).errors?.map((error) => error.field)).toEqual([field]);
    });

    it.each<[string, string]>([
      ['name', 'asc'],
      ['name', 'desc'],
      ['validFrom', 'asc'],
      ['updatedAt', 'desc'],
    ])('sorts by %s %s and breaks ties by id, page after page', async (sort, order) => {
      const created: RuleView[] = [];
      for (const name of ['Same', 'Same', 'Other', 'Same', 'Other']) {
        created.push(await create(percentageRule({ name })));
      }
      // Equal sort keys for every rule of a name: only the tie-break orders them.
      await pool.query(
        `update pricing_rule set updated_at = '2026-11-01T00:00:00Z' where id = any($1)`,
        [created.map((rule) => rule.id)],
      );
      const pageOf = async (page: number): Promise<number[]> => {
        const response = await request(server())
          .get(`/pricing-rules?sort=${sort}&order=${order}&pageSize=2&page=${String(page)}`)
          .set('Authorization', as('data_analyst'))
          .expect(200);
        return (response.body as { items: RuleView[] }).items.map((rule) => rule.id);
      };

      const seen = [...(await pageOf(1)), ...(await pageOf(2)), ...(await pageOf(3))];

      const ids = (name: string): number[] =>
        created.filter((rule) => rule.name === name).map((rule) => rule.id);
      const byName = order === 'asc' ? ['Other', 'Same'] : ['Same', 'Other'];
      const expected =
        sort === 'name'
          ? byName.flatMap(ids)
          : created.map((rule) => rule.id).sort((a, b) => a - b);
      expect(seen).toEqual(expected);
    });

    it('combines the status, kind, target and segmentCode filters', async () => {
      const otherProductId = await insertProduct(pool, categoryId, { ean: validEan(2) });
      const wanted = await create(percentageRule({ segmentCode: 'loyalty' }));
      await create(percentageRule({ segmentCode: 'pass' }));
      await create(percentageRule({ segmentCode: 'loyalty', productId: otherProductId }));
      await create({
        ...percentageRule({ segmentCode: 'loyalty' }),
        percentageOff: undefined,
        kind: 'fixed_amount',
        amountOffCents: 50,
      });
      const byCategory = await create(percentageRule({ productId: undefined, categoryId }));
      await transition(byCategory.id, 'activate');

      const filtered = await request(server())
        .get(
          `/pricing-rules?status=draft&kind=percentage&productId=${String(productId)}&segmentCode=loyalty`,
        )
        .set('Authorization', as('data_analyst'))
        .expect(200);
      const active = await request(server())
        .get(`/pricing-rules?status=active&categoryId=${String(categoryId)}`)
        .set('Authorization', as('data_analyst'))
        .expect(200);

      expect((filtered.body as { items: RuleView[] }).items.map((rule) => rule.id)).toEqual([
        wanted.id,
      ]);
      expect((active.body as { items: RuleView[] }).items.map((rule) => rule.id)).toEqual([
        byCategory.id,
      ]);
    });

    it('keeps only the rules in force at activeAt, Paris time windows included', async () => {
      const saturdayEvening = await create(
        percentageRule({ timeWindows: [{ isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' }] }),
      );
      const saturdayMorning = await create(
        percentageRule({ timeWindows: [{ isoWeekday: 6, startsAt: '08:00', endsAt: '10:00' }] }),
      );
      await transition(saturdayEvening.id, 'activate');
      await transition(saturdayMorning.id, 'activate');
      await create();

      const response = await request(server())
        .get(`/pricing-rules?activeAt=${encodeURIComponent('2026-10-03T18:30:00+02:00')}`)
        .set('Authorization', as('data_analyst'))
        .expect(200);

      expect((response.body as { items: RuleView[] }).items.map((rule) => rule.id)).toEqual([
        saturdayEvening.id,
      ]);
    });

    it.each([
      'pageSize=101',
      'pageSize=0',
      'page=0',
      'page=abc',
      'status=deleted',
      'kind=bogus',
      'productId=-1',
      'productId=9007199254740992',
      'categoryId=32768',
      'segment=loyalty',
      'activeAt=2026-10-03T18:30:00',
      'unknown=1',
    ])('answers 400 to %s', async (query) => {
      const response = await request(server())
        .get(`/pricing-rules?${query}`)
        .set('Authorization', as('data_analyst'));

      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });
  });

  describe('request validation (400)', () => {
    it.each<[string, () => RuleBody, string]>([
      ['a missing kind', () => ({ ...percentageRule(), kind: undefined }), 'kind'],
      ['an unknown kind', () => percentageRule({ kind: 'bogus' }), 'kind'],
      ['a field of another kind', () => percentageRule({ amountOffCents: 100 }), 'amountOffCents'],
      ['an unknown field', () => percentageRule({ colour: 'red' }), 'colour'],
      [
        'a missing discount field',
        () => ({ ...percentageRule(), percentageOff: undefined }),
        'percentageOff',
      ],
      ['a string percentage', () => percentageRule({ percentageOff: '10' }), 'percentageOff'],
      [
        'a local date-time',
        () => percentageRule({ validFrom: '2026-10-01T00:00:00' }),
        'validFrom',
      ],
      [
        'a malformed window',
        () => percentageRule({ timeWindows: [{ isoWeekday: 1 }] }),
        'timeWindows.0.startsAt',
      ],
      ['a name over 120 characters', () => percentageRule({ name: 'n'.repeat(121) }), 'name'],
      [
        'a description over 1000 characters',
        () => percentageRule({ description: 'd'.repeat(1001) }),
        'description',
      ],
      [
        'a product id beyond the safe integers',
        () => percentageRule({ productId: 1e19 }),
        'productId',
      ],
      [
        'a category id beyond a smallint',
        () => percentageRule({ productId: undefined, categoryId: 32_768 }),
        'categoryId',
      ],
    ])('rejects %s on creation', async (_case, body, field) => {
      const response = await request(server())
        .post('/pricing-rules')
        .set('Authorization', as('pricing_manager'))
        .send(body());

      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).errors?.map((error) => error.field)).toContain(field);
    });

    it.each<[string, RuleBody, string]>([
      ['a missing version', { name: 'x' }, 'version'],
      ['a discount field without kind', { version: 1, percentageOff: 5 }, 'percentageOff'],
      ['a null name', { version: 1, name: null }, 'name'],
      ['a name over 120 characters', { version: 1, name: 'n'.repeat(121) }, 'name'],
      [
        'a description over 1000 characters',
        { version: 1, description: 'd'.repeat(1001) },
        'description',
      ],
      ['a category id beyond a smallint', { version: 1, categoryId: 32_768 }, 'categoryId'],
      ['a product id beyond the safe integers', { version: 1, productId: 2 ** 53 }, 'productId'],
      [
        'a field of another kind',
        { version: 1, kind: 'percentage', percentageOff: 5, buyQuantity: 2 },
        'buyQuantity',
      ],
    ])('rejects %s on update', async (_case, body, field) => {
      const created = await create();

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send(body);

      expect(response.status).toBe(400);
      expect(problemOf(response).errors?.map((error) => error.field)).toContain(field);
    });

    it.each(['abc', '0', '-3', '1.5', '1e3', '0x10', '007'])(
      'rejects the path id %s',
      async (id) => {
        const response = await request(server())
          .get(`/pricing-rules/${id}`)
          .set('Authorization', as('pricing_manager'));

        expect(response.status).toBe(400);
      },
    );
  });

  describe('business rules (422)', () => {
    it.each<[string, RuleBody, string]>([
      ['a percentage above 100', { percentageOff: 120 }, 'percentage_out_of_range'],
      ['two targets', { categoryId: 1 }, 'single_target'],
      ['no target', { productId: undefined }, 'single_target'],
      ['a reversed period', { validUntil: '2026-09-01T00:00:00Z' }, 'period_reversed'],
      ['a priority above 1000', { priority: 5000 }, 'priority_out_of_range'],
      [
        'overlapping windows',
        {
          timeWindows: [
            { isoWeekday: 1, startsAt: '08:00', endsAt: '10:00' },
            { isoWeekday: 1, startsAt: '09:00', endsAt: '11:00' },
          ],
        },
        'windows_overlap',
      ],
      ['a blank name', { name: '   ' }, 'name_blank'],
    ])('rejects %s with its code', async (_case, overrides, code) => {
      const response = await request(server())
        .post('/pricing-rules')
        .set('Authorization', as('pricing_manager'))
        .send(percentageRule(overrides));

      expect(response.status).toBe(422);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).code).toBe(code);
    });

    it.each<[string, RuleBody, string, string]>([
      ['product', { productId: 999 }, 'unknown_product', 'The targeted product does not exist.'],
      [
        'category',
        { productId: undefined, categoryId: 999 },
        'unknown_category',
        'The targeted category does not exist.',
      ],
      [
        'segment',
        { segmentCode: 'vip' },
        'unknown_segment',
        'The customer segment does not exist.',
      ],
    ])(
      'answers 422 with a stable code and a readable detail for an unknown %s',
      async (_case, overrides, code, detail) => {
        const response = await request(server())
          .post('/pricing-rules')
          .set('Authorization', as('pricing_manager'))
          .send(percentageRule(overrides));

        expect(response.status).toBe(422);
        expect(problemOf(response)).toMatchObject({ code, detail });
      },
    );

    it('rejects a patch that breaks a rule once merged', async () => {
      const created = await create(percentageRule({ validUntil: '2026-11-01T00:00:00Z' }));

      const response = await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, validFrom: '2026-12-01T00:00:00Z' });

      expect(response.status).toBe(422);
      expect(problemOf(response).code).toBe('period_reversed');
    });
  });

  describe('not found (404)', () => {
    it.each<[string, () => request.Test]>([
      ['GET', () => request(server()).get('/pricing-rules/999')],
      [
        'PATCH',
        () => request(server()).patch('/pricing-rules/999').send({ version: 1, priority: 1 }),
      ],
      [
        'activate',
        () => request(server()).post('/pricing-rules/999/activate').send({ version: 1 }),
      ],
      ['archive', () => request(server()).post('/pricing-rules/999/archive').send({ version: 1 })],
      ['DELETE', () => request(server()).delete('/pricing-rules/999')],
    ])('answers 404 to %s on a missing rule', async (_case, send) => {
      const response = await send().set('Authorization', as('pricing_manager'));

      expect(response.status).toBe(404);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).code).toBe('pricing_rule_not_found');
    });
  });

  describe('authentication and roles', () => {
    it.each<[string, () => request.Test]>([
      ['POST', () => request(server()).post('/pricing-rules').send({})],
      ['GET list', () => request(server()).get('/pricing-rules')],
      ['GET one', () => request(server()).get('/pricing-rules/1')],
      ['PATCH', () => request(server()).patch('/pricing-rules/1').send({})],
      ['activate', () => request(server()).post('/pricing-rules/1/activate').send({ version: 1 })],
      ['archive', () => request(server()).post('/pricing-rules/1/archive').send({ version: 1 })],
      ['DELETE', () => request(server()).delete('/pricing-rules/1')],
    ])('answers 401 to %s without a token', async (_case, send) => {
      const response = await send();

      expect(response.status).toBe(401);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });

    it.each<[string, () => request.Test]>([
      ['POST', () => request(server()).post('/pricing-rules').send({})],
      ['PATCH', () => request(server()).patch('/pricing-rules/1').send({})],
      ['activate', () => request(server()).post('/pricing-rules/1/activate').send({ version: 1 })],
      ['archive', () => request(server()).post('/pricing-rules/1/archive').send({ version: 1 })],
      ['DELETE', () => request(server()).delete('/pricing-rules/1')],
    ])('answers 403 to a data analyst trying to %s', async (_case, send) => {
      const response = await send().set('Authorization', as('data_analyst'));

      expect(response.status).toBe(403);
      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });
  });

  describe('audit trail', () => {
    it('records, write after write, the JWT subject of whoever made it', async () => {
      const created = await create();
      await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', `Bearer ${otherManagerToken}`)
        .send({ version: 1, priority: 3 })
        .expect(200);
      await transition(created.id, 'activate', 2);
      await request(server())
        .post(`/pricing-rules/${String(created.id)}/archive`)
        .set('Authorization', `Bearer ${otherManagerToken}`)
        .send({ version: 3 })
        .expect(200);

      expect(await readPricingRuleAudit(pool, created.id)).toEqual([
        { action: 'INSERT', actor: MANAGER_ID },
        { action: 'UPDATE', actor: OTHER_MANAGER_ID },
        { action: 'UPDATE', actor: MANAGER_ID },
        { action: 'UPDATE', actor: OTHER_MANAGER_ID },
      ]);
    });

    it('audits a change of the time windows of a draft with its actor', async () => {
      const created = await create(
        percentageRule({ timeWindows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }] }),
      );

      await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', `Bearer ${otherManagerToken}`)
        .send({
          version: 1,
          timeWindows: [
            { isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' },
            { isoWeekday: 7, startsAt: '10:00', endsAt: '12:00' },
          ],
        })
        .expect(200);

      expect(await readPricingRuleAudit(pool, created.id, 'pricing_rule_time_window')).toEqual([
        { action: 'INSERT', actor: MANAGER_ID },
        { action: 'INSERT', actor: OTHER_MANAGER_ID },
      ]);
    });

    it('leaves the windows out of the audit trail when a patch keeps them', async () => {
      const created = await create(
        percentageRule({ timeWindows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }] }),
      );

      await request(server())
        .patch(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .send({ version: 1, name: 'Coffee -10 % on Saturdays' })
        .expect(200);

      expect(await readPricingRuleAudit(pool, created.id, 'pricing_rule_time_window')).toEqual([
        { action: 'INSERT', actor: MANAGER_ID },
      ]);
    });

    it('records the actor of a delete', async () => {
      const created = await create();

      await request(server())
        .delete(`/pricing-rules/${String(created.id)}`)
        .set('Authorization', as('pricing_manager'))
        .expect(204);

      expect(await readPricingRuleAudit(pool, created.id)).toContainEqual({
        action: 'DELETE',
        actor: MANAGER_ID,
      });
    });
  });
});
