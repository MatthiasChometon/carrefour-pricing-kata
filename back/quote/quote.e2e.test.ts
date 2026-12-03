import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { issueTestToken } from '../auth/testing/public.ts';
import type { Role } from '../auth/public.ts';
import { insertCategory, insertProduct, validEan } from '../catalog/testing/public.ts';
import { createTestApp } from '../testing/create-test-app.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../pricing-rule/testing/public.ts';
import { CLOCK } from '../shared/infrastructure/clock/clock.token.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../testing/clear-test-data.ts';
import type { QuoteLineResponse, QuoteResponse } from './application/quote-response.type.ts';
import { QUOTE_NOW, quoteClock } from './testing/test-clock.ts';
import { insertTimeWindow } from './testing/time-window.builder.ts';

const PROBLEM_JSON = /^application\/problem\+json/;

/** Thursday 12 November 2026, 10:00 in Paris: inside the validity of the built rules. */
const THURSDAY_MORNING = '2026-11-12T10:00:00+01:00';
/** Friday 13 November 2026, inside and after a 17:00-19:00 happy hour. */
const FRIDAY_HAPPY_HOUR = '2026-11-13T17:30:00+01:00';
const FRIDAY_AFTER_HAPPY_HOUR = '2026-11-13T19:00:00+01:00';

type QuoteBody = Record<string, unknown>;

/** UX budget for an immediate answer; a slow CI runner may raise it with QUOTE_BUDGET_MS. */
const QUOTE_BUDGET_MS = Number(process.env['QUOTE_BUDGET_MS'] ?? 100);

describe('/quotes', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let drinks: number;
  let bakery: number;
  const tokens = new Map<Role, string>();

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;
  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  const post = (body: QuoteBody, role: Role = 'pricing_manager'): request.Test =>
    request(server()).post('/quotes').set('Authorization', as(role)).send(body);

  const quote = async (body: QuoteBody): Promise<QuoteResponse> =>
    (await post({ at: THURSDAY_MORNING, ...body }).expect(200)).body as QuoteResponse;

  const product = (categoryId: number, sequence: number, basePriceCents: number): Promise<number> =>
    insertProduct(pool, categoryId, { ean: validEan(sequence), basePriceCents });

  /** An active rule on `productId`, valid from 2026-09-01 to 2026-12-01. */
  const rule = (
    productId: number | null,
    overrides: Partial<PricingRuleRow> = {},
  ): Promise<number> =>
    insertPricingRule(pool, buildPricingRule(productId ?? 0, { status: 'active', ...overrides }));

  const fridayHappyHour = async (categoryId: number): Promise<number> => {
    const id = await rule(null, {
      name: 'Drinks happy hour -20 %',
      product_id: null,
      category_id: categoryId,
      percentage_off: 20,
    });
    await insertTimeWindow(pool, id, { isoWeekday: 5, startsAt: '17:00', endsAt: '19:00' });
    return id;
  };

  const lineOf = (body: QuoteResponse, productId: number): QuoteLineResponse | undefined =>
    body.lines.find((line) => line.productId === productId);

  beforeAll(() => {
    pool = createTestPool();
  });

  // A fresh app per test: the in-memory throttler starts empty, so no test spends another's quota.
  // Its clock is stopped at QUOTE_NOW, the instant a quote without `at` is priced at.
  beforeEach(async () => {
    await clearTestData(pool);
    drinks = await insertCategory(pool, 'drinks');
    bakery = await insertCategory(pool, 'bakery');
    app = await createTestApp({
      override: (builder) => builder.overrideProvider(CLOCK).useValue(quoteClock),
    });
    tokens.set('pricing_manager', await issueTestToken(app, { id: '7', role: 'pricing_manager' }));
    tokens.set('data_analyst', await issueTestToken(app, { id: '8', role: 'data_analyst' }));
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('pricing', () => {
    it('prices a basket mixing the three kinds of rule, line by line, with the totals', async () => {
      const coffee = await product(drinks, 1, 450);
      const water = await product(drinks, 2, 90);
      const bread = await product(bakery, 3, 120);
      const salt = await product(bakery, 4, 99);
      const tenPercent = await rule(coffee, { name: 'Coffee -10 %', percentage_off: 10 });
      const twoPlusOne = await rule(water, {
        name: 'Water 2+1',
        kind: 'buy_x_get_y',
        percentage_off: null,
        buy_quantity: 2,
        get_quantity: 1,
      });
      const twentyCents = await rule(bread, {
        name: 'Bread -0.20',
        kind: 'fixed_amount',
        percentage_off: null,
        amount_off_cents: 20,
      });

      const body = await quote({
        lines: [
          { productId: coffee, quantity: 2 },
          { productId: water, quantity: 3 },
          { productId: bread, quantity: 2 },
          { productId: salt, quantity: 1 },
        ],
      });

      expect(body).toEqual({
        lines: [
          {
            productId: coffee,
            label: 'Test product',
            quantity: 2,
            unitPriceCents: 450,
            baseTotalCents: 900,
            discountCents: 90,
            totalCents: 810,
            appliedRules: [
              { id: tenPercent, name: 'Coffee -10 %', kind: 'percentage', discountCents: 90 },
            ],
          },
          {
            productId: water,
            label: 'Test product',
            quantity: 3,
            unitPriceCents: 90,
            baseTotalCents: 270,
            discountCents: 90,
            totalCents: 180,
            appliedRules: [
              { id: twoPlusOne, name: 'Water 2+1', kind: 'buy_x_get_y', discountCents: 90 },
            ],
          },
          {
            productId: bread,
            label: 'Test product',
            quantity: 2,
            unitPriceCents: 120,
            baseTotalCents: 240,
            discountCents: 40,
            totalCents: 200,
            appliedRules: [
              { id: twentyCents, name: 'Bread -0.20', kind: 'fixed_amount', discountCents: 40 },
            ],
          },
          {
            productId: salt,
            label: 'Test product',
            quantity: 1,
            unitPriceCents: 99,
            baseTotalCents: 99,
            discountCents: 0,
            totalCents: 99,
            appliedRules: [],
          },
        ],
        baseTotalCents: 1509,
        discountCents: 220,
        totalCents: 1289,
        segmentCode: 'standard',
        at: '2026-11-12T09:00:00.000Z',
      });
    });

    it('resolves conflicts: a stackable leader chains the stackable rules only', async () => {
      const coffee = await product(drinks, 1, 1000);
      const category = await rule(null, {
        product_id: null,
        category_id: drinks,
        percentage_off: 10,
        priority: 200,
        stackable: true,
      });
      await rule(coffee, { percentage_off: 50, priority: 150, stackable: false });
      const fixed = await rule(coffee, {
        kind: 'fixed_amount',
        percentage_off: null,
        amount_off_cents: 100,
        priority: 100,
        stackable: true,
      });

      const body = await quote({ lines: [{ productId: coffee, quantity: 1 }] });

      expect(lineOf(body, coffee)).toMatchObject({
        discountCents: 200,
        totalCents: 800,
        appliedRules: [
          { id: category, discountCents: 100 },
          { id: fixed, discountCents: 100 },
        ],
      });
    });

    it('applies a happy hour inside its Paris time window only', async () => {
      const water = await product(drinks, 1, 100);
      const happyHour = await fridayHappyHour(drinks);
      const basket = { lines: [{ productId: water, quantity: 1 }] };

      const during = await quote({ ...basket, at: FRIDAY_HAPPY_HOUR });
      const after = await quote({ ...basket, at: FRIDAY_AFTER_HAPPY_HOUR });

      expect(lineOf(during, water)).toMatchObject({
        totalCents: 80,
        appliedRules: [{ id: happyHour, discountCents: 20 }],
      });
      expect(lineOf(after, water)).toMatchObject({ totalCents: 100, appliedRules: [] });
    });

    it('applies a segment rule to that segment only', async () => {
      const coffee = await product(drinks, 1, 400);
      const loyalty = await rule(coffee, { segment_code: 'loyalty', percentage_off: 15 });
      const basket = { lines: [{ productId: coffee, quantity: 1 }] };

      const forLoyalty = await quote({ ...basket, segmentCode: 'loyalty' });
      const forStandard = await quote(basket);

      expect(forLoyalty).toMatchObject({ segmentCode: 'loyalty', totalCents: 340 });
      expect(lineOf(forLoyalty, coffee)?.appliedRules).toEqual([
        expect.objectContaining({ id: loyalty, discountCents: 60 }),
      ]);
      expect(forStandard).toMatchObject({ segmentCode: 'standard', totalCents: 400 });
    });

    it('prices at the present instant when none is given', async () => {
      const coffee = await product(drinks, 1, 400);

      const response = await post({ lines: [{ productId: coffee, quantity: 1 }] }).expect(200);

      expect((response.body as QuoteResponse).at).toBe(QUOTE_NOW.toISOString());
    });

    it('lets a data analyst simulate a basket too', async () => {
      const coffee = await product(drinks, 1, 400);

      await post(
        { at: THURSDAY_MORNING, lines: [{ productId: coffee, quantity: 1 }] },
        'data_analyst',
      ).expect(200);
    });

    it('writes nothing: no audit entry, no sale', async () => {
      const coffee = await product(drinks, 1, 400);
      await rule(coffee);
      const writes = async (): Promise<unknown> =>
        (
          await pool.query(
            'select (select count(*) from audit_log) as audits, (select count(*) from sale) as sales',
          )
        ).rows[0];
      const before = await writes();

      await quote({ lines: [{ productId: coffee, quantity: 1 }] });

      expect(await writes()).toEqual(before);
    });
  });

  describe('errors', () => {
    it('answers 401 without a token', async () => {
      const response = await request(server())
        .post('/quotes')
        .send({ lines: [{ productId: 1, quantity: 1 }] })
        .expect(401);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });

    it.each([
      { case: 'no lines field', body: {} },
      { case: 'an empty basket', body: { lines: [] } },
      { case: 'lines not an array', body: { lines: { productId: 1, quantity: 1 } } },
      { case: 'a line that is not an object', body: { lines: [1] } },
      { case: 'a missing quantity', body: { lines: [{ productId: 1 }] } },
      { case: 'a quantity of 0', body: { lines: [{ productId: 1, quantity: 0 }] } },
      { case: 'a quantity of 1000', body: { lines: [{ productId: 1, quantity: 1000 }] } },
      { case: 'a fractional quantity', body: { lines: [{ productId: 1, quantity: 1.5 }] } },
      { case: 'a productId as a string', body: { lines: [{ productId: '1', quantity: 1 }] } },
      { case: 'a negative productId', body: { lines: [{ productId: -1, quantity: 1 }] } },
      {
        case: 'a repeated productId',
        body: {
          lines: [
            { productId: 1, quantity: 1 },
            { productId: 1, quantity: 2 },
          ],
        },
      },
      {
        case: '101 lines',
        body: {
          lines: Array.from({ length: 101 }, (_, index) => ({ productId: index + 1, quantity: 1 })),
        },
      },
      {
        case: 'an unknown field',
        body: { lines: [{ productId: 1, quantity: 1 }], storeCode: 'LYON-01' },
      },
      {
        case: 'an instant without offset',
        body: { lines: [{ productId: 1, quantity: 1 }], at: '2026-11-13T17:30:00' },
      },
      {
        case: 'a segmentCode that is not a string',
        body: { lines: [{ productId: 1, quantity: 1 }], segmentCode: 3 },
      },
    ])('answers 400 to $case', async ({ body }) => {
      const response = await post(body).expect(400);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response).errors?.length).toBeGreaterThan(0);
    });

    it('names the repeated productId error', async () => {
      const response = await post({
        lines: [
          { productId: 1, quantity: 1 },
          { productId: 1, quantity: 2 },
        ],
      }).expect(400);

      expect(problemOf(response).errors).toContainEqual({
        field: 'lines',
        message: 'lines must not repeat a productId',
      });
    });

    it('accepts exactly 100 lines', async () => {
      const ids = await Promise.all(
        Array.from({ length: 100 }, (_, index) => product(drinks, index + 1, 100)),
      );

      const body = await quote({ lines: ids.map((productId) => ({ productId, quantity: 1 })) });

      expect(body.lines).toHaveLength(100);
    });

    it('answers 422 unknown_products, listing every unknown id in the detail and in productIds', async () => {
      const coffee = await product(drinks, 1, 400);

      const response = await post({
        at: THURSDAY_MORNING,
        lines: [
          { productId: 999_998, quantity: 1 },
          { productId: coffee, quantity: 1 },
          { productId: 999_999, quantity: 1 },
        ],
      }).expect(422);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response)).toMatchObject({
        status: 422,
        code: 'unknown_products',
        detail: 'No product has the id 999998, 999999.',
        productIds: [999_998, 999_999],
      });
    });

    it('answers 422 unknown_segment before unknown_products when both are wrong', async () => {
      const response = await post({
        lines: [{ productId: 999_999, quantity: 1 }],
        segmentCode: 'vip',
      }).expect(422);

      expect(problemOf(response)).toMatchObject({ status: 422, code: 'unknown_segment' });
    });

    it('answers 422 unknown_segment', async () => {
      const coffee = await product(drinks, 1, 400);

      const response = await post({
        lines: [{ productId: coffee, quantity: 1 }],
        segmentCode: 'vip',
      }).expect(422);

      expect(problemOf(response)).toMatchObject({ status: 422, code: 'unknown_segment' });
      expect(problemOf(response)).not.toHaveProperty('productIds');
    });
  });

  describe('time budget', () => {
    it(`answers a 20-line basket in under ${QUOTE_BUDGET_MS} ms (median of 10 warm calls)`, async () => {
      const ids: number[] = [];
      for (let sequence = 1; sequence <= 20; sequence++) {
        const productId = await product(
          sequence % 2 === 0 ? drinks : bakery,
          sequence,
          100 + sequence,
        );
        await rule(productId, { percentage_off: 5, stackable: true });
        ids.push(productId);
      }
      await fridayHappyHour(drinks);
      await rule(null, { product_id: null, category_id: bakery, percentage_off: 10, priority: 10 });
      const basket = {
        at: FRIDAY_HAPPY_HOUR,
        lines: ids.map((productId) => ({ productId, quantity: 3 })),
      };

      for (let warmUp = 0; warmUp < 2; warmUp++) {
        await post(basket).expect(200);
      }
      const durations: number[] = [];
      for (let call = 0; call < 10; call++) {
        const started = performance.now();
        await post(basket).expect(200);
        durations.push(performance.now() - started);
      }

      const sorted = [...durations].sort((left, right) => left - right);
      const median = ((sorted[4] ?? 0) + (sorted[5] ?? 0)) / 2;
      expect(median).toBeLessThan(QUOTE_BUDGET_MS);
    });
  });
});
