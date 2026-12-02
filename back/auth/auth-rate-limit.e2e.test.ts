import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ProbeModule } from '../shared/application/testing/probe.module.ts';
import { createTestApp } from '../shared/infrastructure/testing/create-test-app.ts';

const LOGIN_LIMIT = 5;
const LOGIN_IP_LIMIT = 20;
const GLOBAL_LIMIT = 100;

describe('rate limiting', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  const attempt = (
    server: NestExpressApplication,
    email: string,
    forwardedFor?: string,
  ): request.Test => {
    const test = request(server.getHttpServer())
      .post('/auth/token')
      .send({ email, password: 'guess' });
    return forwardedFor === undefined ? test : test.set('x-forwarded-for', forwardedFor);
  };

  const exhaust = async (
    server: NestExpressApplication,
    email: string,
    forwardedFor?: string,
  ): Promise<number[]> => {
    const statuses: number[] = [];
    for (let index = 0; index < LOGIN_LIMIT; index += 1) {
      statuses.push((await attempt(server, email, forwardedFor)).status);
    }
    return statuses;
  };

  it('answers 429 once a client exceeds 5 attempts per minute for one e-mail', async () => {
    app = await createTestApp();

    const statuses = await exhaust(app, 'brute@oneprice.test');
    const blocked = await attempt(app, 'brute@oneprice.test');

    expect(statuses).toEqual([401, 401, 401, 401, 401]);
    expect(blocked.status).toBe(429);
    expect(blocked.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(blocked.headers['retry-after']).toBeDefined();
    expect(blocked.body).toMatchObject({ status: 429, detail: 'Too many requests, retry later.' });
  });

  it('counts an e-mail in any case or padding as the same one', async () => {
    app = await createTestApp();

    await exhaust(app, 'brute@oneprice.test');

    await attempt(app, '  BRUTE@OnePrice.test ').expect(429);
  });

  it('does not lock another e-mail out from the same address', async () => {
    app = await createTestApp();

    await exhaust(app, 'brute@oneprice.test');

    await attempt(app, 'colleague@oneprice.test').expect(401);
  });

  it('answers 429 to one address spraying distinct e-mails', async () => {
    app = await createTestApp();

    const statuses: number[] = [];
    for (let index = 0; index <= LOGIN_IP_LIMIT; index += 1) {
      statuses.push((await attempt(app, `spray-${String(index)}@oneprice.test`)).status);
    }

    expect(statuses.slice(0, LOGIN_IP_LIMIT).every((status) => status === 401)).toBe(true);
    expect(statuses[LOGIN_IP_LIMIT]).toBe(429);
  });

  it('tells clients apart by X-Forwarded-For behind a trusted proxy', async () => {
    app = await createTestApp({ config: { trustProxy: 1 } });

    await exhaust(app, 'brute@oneprice.test', '203.0.113.1');

    await attempt(app, 'brute@oneprice.test', '203.0.113.1').expect(429);
    await attempt(app, 'brute@oneprice.test', '203.0.113.2').expect(401);
  });

  it('ignores X-Forwarded-For when no proxy is trusted', async () => {
    app = await createTestApp();

    await exhaust(app, 'brute@oneprice.test', '203.0.113.1');

    await attempt(app, 'brute@oneprice.test', '203.0.113.2').expect(429);
  });

  it('throttles anonymous bursts on private routes before the JWT guard answers 401', async () => {
    app = await createTestApp({ imports: [ProbeModule] });
    const server = app.getHttpServer();

    const statuses: number[] = [];
    for (let index = 0; index <= GLOBAL_LIMIT; index += 1) {
      statuses.push((await request(server).get('/test-probe/authenticated')).status);
    }

    expect(statuses.slice(0, GLOBAL_LIMIT).every((status) => status === 401)).toBe(true);
    expect(statuses[GLOBAL_LIMIT]).toBe(429);
  });
});
