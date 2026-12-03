import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { issueTestToken } from '../auth/testing/public.ts';
import type { Role } from '../auth/public.ts';
import { insertCategory, insertProduct } from '../catalog/testing/public.ts';
import { createTestApp } from '../testing/create-test-app.ts';
import { ShadowingSceneFinder } from './domain/shadowing/scene/shadowing-scene-finder.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../testing/clear-test-data.ts';

/** Friday 8 January 2027, inside and after a 17:00-19:00 happy hour (Paris). */
const FRIDAY_HAPPY_HOUR = '2027-01-08T17:30:00+01:00';
const FRIDAY_AFTER_HAPPY_HOUR = '2027-01-08T19:00:00+01:00';

type RuleBody = Record<string, unknown>;
type Shadowing = { fullyShadowed: boolean; shadowedBy: Record<string, unknown>[] };
type RuleDetail = { id: number; version: number; shadowing: Shadowing };
type Quote = { lines: { appliedRules: { id: number }[] }[] };

/**
 * The warning against the price engine: what `shadowing` says of a rule, `POST /quotes` does
 * (ADR 0028). Rules go through the API, from creation to activation, as a manager would.
 */
describe('/pricing-rules/:id shadowing', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let productId: number;
  let categoryId: number;
  const tokens = new Map<Role, string>();

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;
  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  /** Open-ended from October 2026: in force on the real clock of the e2e tests. */
  const percentageRule = (overrides: RuleBody = {}): RuleBody => ({
    kind: 'percentage',
    name: 'Coffee -10 %',
    percentageOff: 10,
    productId,
    validFrom: '2026-10-01T00:00:00+02:00',
    ...overrides,
  });

  const categoryRule = (overrides: RuleBody = {}): RuleBody =>
    percentageRule({
      name: 'Drinks -20 %',
      percentageOff: 20,
      productId: undefined,
      categoryId,
      ...overrides,
    });

  /** Creates the rule as a draft and activates it; the activation answer. */
  const activated = async (body: RuleBody): Promise<RuleDetail> => {
    const created = await request(server())
      .post('/pricing-rules')
      .set('Authorization', as('pricing_manager'))
      .send(body)
      .expect(201);
    const response = await request(server())
      .post(`/pricing-rules/${String((created.body as RuleDetail).id)}/activate`)
      .set('Authorization', as('pricing_manager'))
      .send({ version: (created.body as RuleDetail).version })
      .expect(200);
    return response.body as RuleDetail;
  };

  const shadowingOf = async (id: number): Promise<Shadowing> => {
    const response = await request(server())
      .get(`/pricing-rules/${String(id)}`)
      .set('Authorization', as('data_analyst'))
      .expect(200);
    return (response.body as RuleDetail).shadowing;
  };

  /** The ids of the rules the price engine applies to one unit of the product at `at`. */
  const appliedAt = async (at: string): Promise<number[]> => {
    const response = await request(server())
      .post('/quotes')
      .set('Authorization', as('pricing_manager'))
      .send({ at, lines: [{ productId, quantity: 1 }] })
      .expect(200);
    return (response.body as Quote).lines[0]?.appliedRules.map(({ id }) => id) ?? [];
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
    tokens.set('pricing_manager', await issueTestToken(app, { id: '7', role: 'pricing_manager' }));
    tokens.set('data_analyst', await issueTestToken(app, { id: '8', role: 'data_analyst' }));
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('warns on activation that a rule of higher priority beats it everywhere, as the quote does', async () => {
    // Arrange
    const drinks = await activated(categoryRule({ priority: 50 }));

    // Act
    const coffee = await activated(percentageRule({ priority: 10 }));

    // Assert
    expect(coffee.shadowing).toEqual({
      fullyShadowed: true,
      shadowedBy: [
        {
          id: drinks.id,
          name: 'Drinks -20 %',
          priority: 50,
          stackable: false,
          reason: 'higher_priority',
          everywhere: true,
        },
      ],
    });
    expect(await appliedAt(FRIDAY_HAPPY_HOUR)).toEqual([drinks.id]);
    expect(await shadowingOf(drinks.id)).toEqual({ fullyShadowed: false, shadowedBy: [] });
  });

  it('reports a happy hour that beats it only during the happy hour', async () => {
    // Arrange
    const happyHour = await activated(
      categoryRule({
        priority: 50,
        timeWindows: [{ isoWeekday: 5, startsAt: '17:00', endsAt: '19:00' }],
      }),
    );
    const coffee = await activated(percentageRule({ priority: 10 }));

    // Act
    const shadowing = await shadowingOf(coffee.id);

    // Assert
    expect(shadowing).toMatchObject({
      fullyShadowed: false,
      shadowedBy: [{ id: happyHour.id, reason: 'higher_priority', everywhere: false }],
    });
    expect(await appliedAt(FRIDAY_HAPPY_HOUR)).toEqual([happyHour.id]);
    expect(await appliedAt(FRIDAY_AFTER_HAPPY_HOUR)).toEqual([coffee.id]);
  });

  it('reports each of two rules of the same priority, the larger discount winning', async () => {
    // Arrange
    const tenPercent = await activated(percentageRule({ priority: 10 }));
    const twentyPercent = await activated(categoryRule({ priority: 10 }));

    // Act
    const [ofTen, ofTwenty] = await Promise.all([
      shadowingOf(tenPercent.id),
      shadowingOf(twentyPercent.id),
    ]);

    // Assert
    expect(ofTen).toMatchObject({
      fullyShadowed: false,
      shadowedBy: [{ id: twentyPercent.id, reason: 'same_priority', everywhere: false }],
    });
    expect(ofTwenty).toMatchObject({
      fullyShadowed: false,
      shadowedBy: [{ id: tenPercent.id, reason: 'same_priority', everywhere: false }],
    });
    expect(await appliedAt(FRIDAY_HAPPY_HOUR)).toEqual([twentyPercent.id]);
  });

  it('does not warn about a stackable rule that leaves something to stack on', async () => {
    // Arrange
    const drinks = await activated(categoryRule({ priority: 50, stackable: true }));
    const coffee = await activated(percentageRule({ priority: 10, stackable: true }));

    // Act
    const shadowing = await shadowingOf(coffee.id);

    // Assert
    expect(shadowing).toEqual({ fullyShadowed: false, shadowedBy: [] });
    expect(await appliedAt(FRIDAY_HAPPY_HOUR)).toEqual([drinks.id, coffee.id]);
  });

  it('warns about a rule for one segment without saying it beats it everywhere', async () => {
    // Arrange
    const loyalty = await activated(categoryRule({ priority: 50, segmentCode: 'loyalty' }));

    // Act
    const coffee = await activated(percentageRule({ priority: 10 }));

    // Assert
    expect(coffee.shadowing).toMatchObject({
      fullyShadowed: false,
      shadowedBy: [{ id: loyalty.id, everywhere: false }],
    });
    expect(await appliedAt(FRIDAY_HAPPY_HOUR)).toEqual([coffee.id]);
  });

  it('leaves the rule a draft when the warning cannot be read, so a retry can activate it', async () => {
    // Arrange
    const created = await request(server())
      .post('/pricing-rules')
      .set('Authorization', as('pricing_manager'))
      .send(percentageRule())
      .expect(201);
    const { id, version } = created.body as RuleDetail;
    const failing = await createTestApp({
      override: (builder) =>
        builder.overrideProvider(ShadowingSceneFinder).useValue({
          find: () => Promise.reject(new Error('scene query failed')),
        }),
    });

    try {
      // Act
      await request(failing.getHttpServer())
        .post(`/pricing-rules/${String(id)}/activate`)
        .set('Authorization', as('pricing_manager'))
        .send({ version })
        .expect(500);
    } finally {
      await failing.close();
    }

    // Assert
    const { rows } = await pool.query('select status, version from pricing_rule where id = $1', [
      id,
    ]);
    expect(rows).toEqual([{ status: 'draft', version }]);
    await request(server())
      .post(`/pricing-rules/${String(id)}/activate`)
      .set('Authorization', as('pricing_manager'))
      .send({ version })
      .expect(200);
  });
});
