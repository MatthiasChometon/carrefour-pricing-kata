import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp } from '../shared/infrastructure/testing/create-test-app.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { testDatabaseUrl } from '../shared/infrastructure/testing/test-database-url.ts';
import { DatabaseProbe } from './domain/database-probe.ts';
import { UnreachableDatabase } from './testing/unreachable-database.ts';

/** Port 1 (tcpmux) is closed on any developer machine and CI runner. */
const deadDatabaseUrl = (): string => {
  const url = new URL(testDatabaseUrl());
  url.port = '1';
  return url.toString();
};

const READINESS_BUDGET_MS = 3_000;

describe('health endpoints', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('reports liveness without a token', async () => {
    app = await createTestApp();

    await request(app.getHttpServer()).get('/health/live').expect(200, { status: 'ok' });
  });

  it('reports readiness once the database answers', async () => {
    app = await createTestApp();

    await request(app.getHttpServer()).get('/health/ready').expect(200, { status: 'ok' });
  });

  it('answers 503 problem+json when the database is unreachable', async () => {
    app = await createTestApp({
      override: (builder) =>
        builder.overrideProvider(DatabaseProbe).useValue(new UnreachableDatabase()),
    });

    const response = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503)
      .expect('content-type', /^application\/problem\+json/);

    expect(problemOf(response).detail).toBe('The database is unreachable.');
  });

  it('answers 503 quickly when the database refuses the connection', async () => {
    app = await createTestApp({
      config: {
        database: { url: deadDatabaseUrl(), statementTimeoutMs: 5_000, queryTimeoutMs: 5_000 },
      },
    });
    const startedAt = performance.now();

    await request(app.getHttpServer()).get('/health/ready').expect(503);

    expect(performance.now() - startedAt).toBeLessThan(READINESS_BUDGET_MS);
  });
});
