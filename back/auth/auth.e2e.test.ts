import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Role } from './domain/account/role.ts';
import { createTestApp } from '../testing/create-test-app.ts';
import { problemOf } from '../shared/infrastructure/testing/response-body.ts';
import { createTestPool } from '../shared/infrastructure/testing/test-pool.ts';
import type { TokenResponse } from './application/token/token-response.type.ts';
import { issueTestToken } from './testing/issue-test-token.ts';
import { type TestUser, clearAppUsers, insertAppUser } from './testing/app-user.builder.ts';
import {
  TEST_CAPTCHA_TOKEN,
  UNAVAILABLE_CAPTCHA_TOKEN,
} from './testing/captcha/fake-captcha-verifier.ts';
import { ProbeModule } from '../testing/probe/probe.module.ts';

const PROBLEM_JSON = /^application\/problem\+json/;

describe('authentication and authorisation', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let analyst: TestUser;

  const tokenFor = (role: Role): Promise<string> => issueTestToken(app, { id: '1', role });

  beforeAll(async () => {
    pool = createTestPool();
    await clearAppUsers(pool);
    analyst = await insertAppUser(pool, { role: 'data_analyst' });
  });

  // A fresh app per test: the in-memory throttler starts empty, so no test spends another's quota.
  beforeEach(async () => {
    app = await createTestApp({ imports: [ProbeModule] });
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await clearAppUsers(pool);
    await pool.end();
  });

  describe('POST /auth/token', () => {
    it('issues a bearer token that opens the protected routes', async () => {
      const login = await request(app.getHttpServer())
        .post('/auth/token')
        .send({
          email: analyst.email,
          password: analyst.password,
          captchaToken: TEST_CAPTCHA_TOKEN,
        })
        .expect(200);

      const token = login.body as TokenResponse;
      expect(token.tokenType).toBe('Bearer');
      expect(token.expiresIn).toBe(900);
      await request(app.getHttpServer())
        .get('/test-probe/authenticated')
        .auth(token.accessToken, { type: 'bearer' })
        .expect(200, { reached: true });
    });

    it('answers an unknown email and a wrong password with the same 401', async () => {
      const unknownEmail = await request(app.getHttpServer())
        .post('/auth/token')
        .send({
          email: 'nobody@oneprice.test',
          password: analyst.password,
          captchaToken: TEST_CAPTCHA_TOKEN,
        })
        .expect(401);
      const wrongPassword = await request(app.getHttpServer())
        .post('/auth/token')
        .send({
          email: analyst.email,
          password: 'not-the-password',
          captchaToken: TEST_CAPTCHA_TOKEN,
        })
        .expect(401);

      expect(problemOf(unknownEmail)).toMatchObject({
        detail: 'Invalid email or password.',
        code: 'invalid_credentials',
      });
      expect(problemOf(wrongPassword).detail).toBe(problemOf(unknownEmail).detail);
      expect(problemOf(wrongPassword).code).toBe(problemOf(unknownEmail).code);
    });

    it('rejects malformed credentials with the list of invalid fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/token')
        .send({ email: 'not-an-email', password: '', captchaToken: TEST_CAPTCHA_TOKEN })
        .expect(400);

      const fields = problemOf(response).errors?.map(({ field }) => field);
      expect(new Set(fields)).toEqual(new Set(['email', 'password']));
    });

    it('answers 400 without a captcha token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/token')
        .send({ email: analyst.email, password: analyst.password })
        .expect(400);

      const fields = problemOf(response).errors?.map(({ field }) => field);
      expect(new Set(fields)).toEqual(new Set(['captchaToken']));
    });

    it('answers 422 captcha_failed to a rejected token, even with the right password', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/token')
        .send({ email: analyst.email, password: analyst.password, captchaToken: 'bot-token' })
        .expect(422)
        .expect('content-type', PROBLEM_JSON);

      expect(problemOf(response)).toMatchObject({ status: 422, code: 'captcha_failed' });
    });

    it('checks the captcha before the credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/token')
        .send({ email: analyst.email, password: 'not-the-password', captchaToken: 'bot-token' })
        .expect(422);

      expect(problemOf(response).code).toBe('captcha_failed');
    });

    it('fails closed with 503 captcha_unavailable when Cloudflare gives no answer', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/token')
        .send({
          email: analyst.email,
          password: analyst.password,
          captchaToken: UNAVAILABLE_CAPTCHA_TOKEN,
        })
        .expect(503)
        .expect('content-type', PROBLEM_JSON)
        .expect('retry-after', '30');

      expect(problemOf(response)).toMatchObject({ status: 503, code: 'captcha_unavailable' });
    });
  });

  describe('guards', () => {
    it('answers 401 problem+json without a token', async () => {
      const response = await request(app.getHttpServer())
        .get('/test-probe/authenticated')
        .expect(401)
        .expect('content-type', PROBLEM_JSON)
        .expect('www-authenticate', 'Bearer');

      const problem = problemOf(response);
      expect(problem).toMatchObject({
        type: 'about:blank',
        title: 'Unauthorized',
        status: 401,
        detail: 'A valid bearer token is required.',
        instance: '/test-probe/authenticated',
      });
      expect(problem.correlationId).toBe(response.headers['x-request-id']);
    });

    it('answers 401 for a forged token', async () => {
      await request(app.getHttpServer())
        .get('/test-probe/authenticated')
        .auth('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.forged', { type: 'bearer' })
        .expect(401);
    });

    it('answers 403 when the role is not allowed on the route', async () => {
      const response = await request(app.getHttpServer())
        .get('/test-probe/managers-only')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .expect(403)
        .expect('content-type', PROBLEM_JSON);

      expect(problemOf(response)).toMatchObject({ status: 403, title: 'Forbidden' });
    });

    it('lets the allowed role through', async () => {
      await request(app.getHttpServer())
        .get('/test-probe/managers-only')
        .auth(await tokenFor('pricing_manager'), { type: 'bearer' })
        .expect(200, { reached: true });
    });

    it('reads the bearer scheme case-insensitively', async () => {
      await request(app.getHttpServer())
        .get('/test-probe/authenticated')
        .set('authorization', `bearer ${await tokenFor('data_analyst')}`)
        .expect(200, { reached: true });
    });
  });

  describe('request validation', () => {
    it('rejects an unknown field with 400 and names it', async () => {
      const response = await request(app.getHttpServer())
        .post('/test-probe/payload')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .send({ label: 'ok', quantity: 2, isAdmin: true })
        .expect(400)
        .expect('content-type', PROBLEM_JSON);

      expect(problemOf(response)).toMatchObject({
        status: 400,
        detail: 'The request is invalid.',
        errors: [{ field: 'isAdmin', message: 'property isAdmin should not exist' }],
      });
    });

    it('accepts a valid payload', async () => {
      await request(app.getHttpServer())
        .post('/test-probe/payload')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .send({ label: 'ok', quantity: 2 })
        .expect(201, { label: 'ok', quantity: 2 });
    });

    it('answers malformed JSON with a 400 problem', async () => {
      await request(app.getHttpServer())
        .post('/test-probe/payload')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .set('content-type', 'application/json')
        .send('{"label":')
        .expect(400)
        .expect('content-type', PROBLEM_JSON);
    });

    it('refuses a body that is not JSON with 415', async () => {
      await request(app.getHttpServer())
        .post('/test-probe/payload')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .set('content-type', 'text/plain')
        .send('label=ok')
        .expect(415)
        .expect('content-type', PROBLEM_JSON);
    });

    it('refuses a __proto__ member with 400', async () => {
      const response = await request(app.getHttpServer())
        .post('/test-probe/payload')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .set('content-type', 'application/json')
        .send('{"label":"ok","quantity":2,"__proto__":{"isAdmin":true}}')
        .expect(400)
        .expect('content-type', PROBLEM_JSON);

      expect(problemOf(response).detail).toBe(
        'The request body must not contain a "__proto__" member.',
      );
    });

    it('refuses a JSON body above 128 KiB with 413', async () => {
      await request(app.getHttpServer())
        .post('/test-probe/payload')
        .auth(await tokenFor('data_analyst'), { type: 'bearer' })
        .send({ label: 'x'.repeat(130 * 1024), quantity: 1 })
        .expect(413)
        .expect('content-type', PROBLEM_JSON);
    });
  });

  describe('unexpected errors', () => {
    it('answers 500 with the correlation id and without leaking the cause', async () => {
      const response = await request(app.getHttpServer())
        .get('/test-probe/crash')
        .set('x-request-id', 'trace-me-42')
        .auth(await tokenFor('pricing_manager'), { type: 'bearer' })
        .expect(500)
        .expect('x-request-id', 'trace-me-42');

      expect(problemOf(response)).toMatchObject({ status: 500, correlationId: 'trace-me-42' });
      expect(response.text).not.toMatch(/10\.0\.0\.12|hunter2|stack/);
    });
  });
});
