import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './shared/infrastructure/testing/create-test-app.ts';
import { TEST_CORS_ORIGIN } from './shared/infrastructure/testing/test-config.builder.ts';

describe('HTTP edge', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('sends the security headers and hides the framework', async () => {
    const response = await request(app.getHttpServer()).get('/health/live').expect(200);

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['strict-transport-security']).toContain('max-age=');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for the configured origins', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/health/live')
      .set('origin', TEST_CORS_ORIGIN);
    const refused = await request(app.getHttpServer())
      .get('/health/live')
      .set('origin', 'https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe(TEST_CORS_ORIGIN);
    expect(refused.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('generates a request id when the client sends none', async () => {
    const response = await request(app.getHttpServer()).get('/health/live').expect(200);

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('answers an unknown route with a 404 problem', async () => {
    const response = await request(app.getHttpServer()).get('/nowhere').expect(404);

    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
  });

  it('serves the Swagger UI and the OpenAPI document', async () => {
    await request(app.getHttpServer()).get('/docs').expect(200).expect('content-type', /html/);
    const document = await request(app.getHttpServer()).get('/docs-json').expect(200);

    const { paths } = document.body as { paths: Record<string, unknown> };
    expect(Object.keys(paths)).toEqual(
      expect.arrayContaining(['/auth/token', '/health/live', '/health/ready']),
    );
  });
});
