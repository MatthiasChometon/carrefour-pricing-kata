import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TokenIssuer } from './auth/domain/token-issuer.ts';
import {
  TEST_CAPTCHA_TOKEN,
  UNAVAILABLE_CAPTCHA_TOKEN,
} from './auth/testing/fake-captcha-verifier.ts';
import { ErrorReporter } from './shared/application/http/error-reporting/error-reporter.ts';
import { ProbeModule } from './shared/application/testing/probe.module.ts';
import { RecordingErrorReporter } from './shared/application/testing/recording-error-reporter.ts';
import { createTestApp } from './shared/infrastructure/testing/create-test-app.ts';
import { problemOf } from './shared/infrastructure/testing/response-body.ts';

describe('error reporting (Sentry port)', () => {
  let app: NestExpressApplication;
  const reporter = new RecordingErrorReporter();

  beforeAll(async () => {
    app = await createTestApp({
      imports: [ProbeModule],
      override: (builder) => builder.overrideProvider(ErrorReporter).useValue(reporter),
    });
  });

  beforeEach(() => {
    reporter.reports.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  const managerToken = async (): Promise<string> =>
    (await app.get(TokenIssuer).issue({ id: '1', role: 'pricing_manager' })).token;

  it('reports an unexpected 500 tagged with the correlationId of the problem', async () => {
    const response = await request(app.getHttpServer())
      .get('/test-probe/crash')
      .auth(await managerToken(), { type: 'bearer' })
      .expect(500);

    const { correlationId } = problemOf(response);
    expect(correlationId).toBe(response.headers['x-request-id']);
    expect(reporter.reports).toHaveLength(1);
    expect(reporter.reports[0]?.context).toEqual({
      requestId: correlationId,
      method: 'GET',
      path: '/test-probe/crash',
    });
    expect(reporter.reports[0]?.error).toBeInstanceOf(Error);
  });

  it('does not report 4xx problems: guards, validation and domain errors', async () => {
    const server = app.getHttpServer();

    await request(server).get('/test-probe/authenticated').expect(401);
    await request(server)
      .post('/auth/token')
      .send({ email: 'not-an-email', password: '', captchaToken: TEST_CAPTCHA_TOKEN })
      .expect(400);
    await request(server)
      .post('/auth/token')
      .send({ email: 'nobody@oneprice.test', password: 'guess', captchaToken: 'bot' })
      .expect(422);
    await request(server).get('/no-such-route').expect(404);

    expect(reporter.reports).toEqual([]);
  });

  it('does not report a 503 captcha_unavailable: Cloudflare down is expected, not a bug', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/token')
      .send({
        email: 'nobody@oneprice.test',
        password: 'guess',
        captchaToken: UNAVAILABLE_CAPTCHA_TOKEN,
      })
      .expect(503);

    expect(problemOf(response)).toMatchObject({ code: 'captcha_unavailable' });
    expect(reporter.reports).toEqual([]);
  });
});
