import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TokenIssuer } from '../auth/domain/token-issuer.ts';
import type { Role } from '../shared/domain/role.ts';
import {
  insertCategory,
  insertProduct,
  validEan,
} from '../shared/infrastructure/testing/catalog.builder.ts';
import { createTestApp } from '../shared/infrastructure/testing/create-test-app.ts';
import {
  buildPricingRule,
  insertPricingRule,
} from '../shared/infrastructure/testing/pricing-rule.builder.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { clearTestData, createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import type { ExportSummaryResponse } from './application/report-response.type.ts';
import { ReportExporter } from './domain/report-exporter.ts';
import { InMemoryReportExporter } from './testing/in-memory-report-exporter.ts';
import { insertSaleWithLines } from './testing/sales.builder.ts';

const PROBLEM_JSON = /^application\/problem\+json/;

/** 10 November 2026 sold one discounted coffee, 11 November nothing: both days are closed. */
const TWO_CLOSED_DAYS = { from: '2026-11-10', to: '2026-11-12' };

describe('POST /reports/exports', () => {
  let pool: Pool;
  let app: NestExpressApplication;
  let warehouse: InMemoryReportExporter;
  let ruleId: number;
  let tokens: Map<Role, string>;

  const server = (): Parameters<typeof request>[0] => app.getHttpServer();

  const as = (role: Role): string => `Bearer ${tokens.get(role) ?? ''}`;

  const post = (body: object | undefined, role: Role = 'pricing_manager'): request.Test => {
    const call = request(server()).post('/reports/exports').set('Authorization', as(role));
    return body === undefined ? call : call.send(body);
  };

  const startApp = async (exporter?: ReportExporter): Promise<void> => {
    app = await createTestApp(
      exporter === undefined
        ? {}
        : { override: (builder) => builder.overrideProvider(ReportExporter).useValue(exporter) },
    );
    const issuer = app.get(TokenIssuer);
    tokens = new Map<Role, string>([
      ['pricing_manager', (await issuer.issue({ id: '7', role: 'pricing_manager' })).token],
      ['data_analyst', (await issuer.issue({ id: '8', role: 'data_analyst' })).token],
    ]);
    // The daily statistics close every day before the refresh.
    await request(server())
      .post('/reports/refresh')
      .set('Authorization', as('pricing_manager'))
      .expect(204);
  };

  beforeAll(() => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await clearTestData(pool);
    const drinks = await insertCategory(pool);
    const coffee = await insertProduct(pool, drinks, { ean: validEan(1), basePriceCents: 450 });
    ruleId = await insertPricingRule(
      pool,
      buildPricingRule(coffee, { name: 'Coffee -10 %', status: 'active' }),
    );
    await insertSaleWithLines(pool, '2026-11-10T10:00:00Z', [
      { productId: coffee, unitPriceCents: 450, applied: [{ ruleId, discountCents: 45 }] },
    ]);
    warehouse = new InMemoryReportExporter();
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('with an exporter', () => {
    beforeEach(async () => {
      await startApp(warehouse);
    });

    it('exports each closed day of the period, an empty day included', async () => {
      const response = await post(TWO_CLOSED_DAYS).expect(200);

      const summary = response.body as ExportSummaryResponse;
      expect(summary).toMatchObject({ ...TWO_CLOSED_DAYS, days: 2, rows: 1 });
      expect(Date.parse(summary.exportedAt)).not.toBeNaN();
      expect(warehouse.rows()).toEqual([
        {
          day: '2026-11-10',
          ruleId,
          segmentCode: 'standard',
          lines: 1,
          units: 1,
          revenueCents: 405,
          discountCents: 45,
          sales: 1,
          basketCents: 405,
          eligibleSales: 1,
        },
      ]);
    });

    it('replaces the exported days when they are exported again', async () => {
      await post(TWO_CLOSED_DAYS).expect(200);

      await post(TWO_CLOSED_DAYS).expect(200);

      expect(warehouse.batches).toHaveLength(2);
      expect(warehouse.rows()).toHaveLength(1);
    });

    it('exports the last closed day without a body', async () => {
      const response = await post(undefined).expect(200);

      expect(response.body as ExportSummaryResponse).toMatchObject({ days: 1 });
    });

    it('refuses a day the daily statistics do not cover yet with 409', async () => {
      const response = await post({ from: '2098-12-31', to: '2099-01-01' }).expect(409);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response)).toMatchObject({
        status: 409,
        code: 'export_period_not_closed',
      });
      expect(warehouse.batches).toEqual([]);
    });

    it('refuses an invalid date or a period over 31 days with 400', async () => {
      await post({ from: '2026-02-30' }).expect(400);

      const tooLong = await post({ from: '2026-10-01', to: '2026-11-02' }).expect(400);

      expect(tooLong.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(warehouse.batches).toEqual([]);
    });

    it('lets only a pricing manager export', async () => {
      const response = await post(TWO_CLOSED_DAYS, 'data_analyst').expect(403);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
    });

    it('allows two exports a minute per user', async () => {
      await post(TWO_CLOSED_DAYS).expect(200);
      await post(TWO_CLOSED_DAYS).expect(200);

      const throttled = await post(TWO_CLOSED_DAYS).expect(429);

      expect(throttled.headers['retry-after']).toMatch(/^\d+$/);
      expect(warehouse.batches).toHaveLength(2);
    });
  });

  describe('without BigQuery settings', () => {
    beforeEach(async () => {
      await startApp();
    });

    it('answers 503 problem+json instead of pretending to export', async () => {
      const response = await post(TWO_CLOSED_DAYS).expect(503);

      expect(response.headers['content-type']).toMatch(PROBLEM_JSON);
      expect(problemOf(response)).toMatchObject({ status: 503, code: 'report_export_disabled' });
    });
  });
});
