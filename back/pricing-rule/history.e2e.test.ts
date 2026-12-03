import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { issueTestToken } from '../auth/testing/public.ts';
import type { Role } from '../auth/public.ts';
import { insertCategory, insertProduct } from '../catalog/testing/public.ts';
import { createTestApp } from '../testing/create-test-app.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../testing/clear-test-data.ts';

const PROBLEM_JSON = /^application\/problem\+json/;
const MANAGER_ID = '7';
const OTHER_MANAGER_ID = '9';

type RuleBody = Record<string, unknown>;
type Created = { id: number; version: number };
type Entry = {
  at: string;
  actor: string | null;
  action: string;
  subject: string;
  changes: { field: string; from: unknown; to: unknown }[];
};
type HistoryPage = { items: Entry[]; page: number; pageSize: number; total: number };

/** Who created and changed a rule and its time windows, read back from the audit trail. */
describe('GET /pricing-rules/:id/history', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let productId: number;
  const tokens = new Map<Role, string>();
  let otherManagerToken: string;

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;
  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  const create = async (overrides: RuleBody = {}): Promise<Created> => {
    const response = await request(server())
      .post('/pricing-rules')
      .set('Authorization', as('pricing_manager'))
      .send({
        kind: 'percentage',
        name: 'Coffee -10 %',
        percentageOff: 10,
        productId,
        validFrom: '2026-10-01T00:00:00+02:00',
        ...overrides,
      })
      .expect(201);
    return response.body as Created;
  };

  const historyOf = (id: number, role: Role = 'data_analyst', query = ''): request.Test =>
    request(server())
      .get(`/pricing-rules/${String(id)}/history${query}`)
      .set('Authorization', as(role));

  beforeAll(() => {
    pool = createTestPool();
  });

  // A fresh app per test: the in-memory throttler starts empty, so no test spends another's quota.
  beforeEach(async () => {
    await clearTestData(pool);
    productId = await insertProduct(pool, await insertCategory(pool));
    app = await createTestApp();
    tokens.set(
      'pricing_manager',
      await issueTestToken(app, { id: MANAGER_ID, role: 'pricing_manager' }),
    );
    tokens.set('data_analyst', await issueTestToken(app, { id: '8', role: 'data_analyst' }));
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

  it('tells who changed what, newest first, with the old and new values', async () => {
    // Arrange
    const created = await create();
    await request(server())
      .patch(`/pricing-rules/${String(created.id)}`)
      .set('Authorization', `Bearer ${otherManagerToken}`)
      .send({ version: 1, priority: 30, validUntil: '2026-12-31T23:00:00Z' })
      .expect(200);
    await request(server())
      .post(`/pricing-rules/${String(created.id)}/activate`)
      .set('Authorization', as('pricing_manager'))
      .send({ version: 2 })
      .expect(200);

    // Act
    const response = await historyOf(created.id).expect(200);

    // Assert
    const history = response.body as HistoryPage;
    expect(history).toMatchObject({ page: 1, pageSize: 20, total: 3 });
    expect(history.items.map(({ actor, action }) => [actor, action])).toEqual([
      [MANAGER_ID, 'updated'],
      [OTHER_MANAGER_ID, 'updated'],
      [MANAGER_ID, 'created'],
    ]);
    expect(history.items[1]).toMatchObject({
      subject: 'rule',
      at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/) as unknown,
      changes: [
        { field: 'validUntil', from: null, to: '2026-12-31T23:00:00.000Z' },
        { field: 'priority', from: 0, to: 30 },
      ],
    });
    expect(history.items[0]?.changes).toEqual([{ field: 'status', from: 'draft', to: 'active' }]);
  });

  it('shows the time windows a change added or removed', async () => {
    // Arrange
    const created = await create({
      timeWindows: [{ isoWeekday: 6, startsAt: '18:00', endsAt: '20:00' }],
    });
    await request(server())
      .patch(`/pricing-rules/${String(created.id)}`)
      .set('Authorization', as('pricing_manager'))
      .send({ version: 1, timeWindows: [{ isoWeekday: 7, startsAt: '10:00', endsAt: '24:00' }] })
      .expect(200);

    // Act
    const response = await historyOf(created.id, 'pricing_manager').expect(200);

    // Assert
    const windows = (response.body as HistoryPage).items.filter(
      ({ subject }) => subject === 'time_window',
    );
    expect(windows.map(({ action, changes }) => [action, changes])).toEqual(
      expect.arrayContaining([
        [
          'deleted',
          [
            { field: 'isoWeekday', from: 6, to: null },
            { field: 'startsAt', from: '18:00', to: null },
            { field: 'endsAt', from: '20:00', to: null },
          ],
        ],
        [
          'created',
          [
            { field: 'isoWeekday', from: null, to: 7 },
            { field: 'startsAt', from: null, to: '10:00' },
            { field: 'endsAt', from: null, to: '24:00' },
          ],
        ],
      ]),
    );
  });

  it('pages the history like the rule list', async () => {
    // Arrange
    const created = await create();
    await request(server())
      .post(`/pricing-rules/${String(created.id)}/activate`)
      .set('Authorization', as('pricing_manager'))
      .send({ version: 1 })
      .expect(200);

    // Act
    const response = await historyOf(created.id, 'data_analyst', '?page=2&pageSize=1').expect(200);

    // Assert
    expect(response.body).toMatchObject({ page: 2, pageSize: 1, total: 2 });
    expect((response.body as HistoryPage).items.map(({ action }) => action)).toEqual(['created']);
  });

  it('keeps the history of a deleted draft readable, its deletion first', async () => {
    // Arrange
    const created = await create();
    await request(server())
      .delete(`/pricing-rules/${String(created.id)}`)
      .set('Authorization', as('pricing_manager'))
      .expect(204);

    // Act
    const response = await historyOf(created.id).expect(200);

    // Assert
    expect(
      (response.body as HistoryPage).items.map(({ actor, action }) => [actor, action]),
    ).toEqual([
      [MANAGER_ID, 'deleted'],
      [MANAGER_ID, 'created'],
    ]);
  });

  it('answers 404 for a rule that never existed', async () => {
    // Act
    const response = await historyOf(999_999);

    // Assert
    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
  });

  it.each(['?page=0', '?pageSize=101', '?page=one'])('answers 400 to %s', async (query) => {
    // Arrange
    const created = await create();

    // Act
    const response = await historyOf(created.id, 'data_analyst', query);

    // Assert
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
  });

  it('answers 401 without a token', async () => {
    // Act
    const response = await request(server()).get('/pricing-rules/1/history');

    // Assert
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
  });
});
