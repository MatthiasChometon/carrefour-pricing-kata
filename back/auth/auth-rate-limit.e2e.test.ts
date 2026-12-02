import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ProbeModule } from '../shared/application/testing/probe.module.ts';
import { CLOUDFLARE_IP_RANGES } from '../shared/infrastructure/config/cloudflare-ip-ranges.constants.ts';
import { createTestApp } from '../shared/infrastructure/testing/create-test-app.ts';
import { CaptchaVerifier } from './domain/captcha-verifier.ts';
import { FakeCaptchaVerifier, TEST_CAPTCHA_TOKEN } from './testing/fake-captcha-verifier.ts';

const LOGIN_LIMIT = 5;
const LOGIN_IP_LIMIT = 20;
const GLOBAL_LIMIT = 100;

/** Supertest connects from loopback: declaring it a Cloudflare range plays the edge server. */
const LOOPBACK_AS_CLOUDFLARE = ['127.0.0.1/32', '::1/128'];

/** The same trick for the BFF: loopback plays the front server forwarding the visitor. */
const LOOPBACK_AS_BFF = ['127.0.0.1/32', '::1/128'];

/** Supertest's own address, however the socket reports it. */
const LOOPBACK = /^(::ffff:127\.0\.0\.1|127\.0\.0\.1|::1)$/;

describe('rate limiting', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  const attempt = (
    server: NestExpressApplication,
    email: string,
    headers: Record<string, string> = {},
    captchaToken = TEST_CAPTCHA_TOKEN,
  ): request.Test =>
    request(server.getHttpServer())
      .post('/auth/token')
      .set(headers)
      .send({ email, password: 'guess', captchaToken });

  const exhaust = async (
    server: NestExpressApplication,
    email: string,
    headers: Record<string, string> = {},
  ): Promise<number[]> => {
    const statuses: number[] = [];
    for (let index = 0; index < LOGIN_LIMIT; index += 1) {
      statuses.push((await attempt(server, email, headers)).status);
    }
    return statuses;
  };

  const forwardedFor = (ip: string): Record<string, string> => ({ 'x-forwarded-for': ip });

  /** What Cloudflare sends: the visitor in both headers, the edge as the TCP peer. */
  const viaCloudflare = (visitor: string): Record<string, string> => ({
    'x-forwarded-for': visitor,
    'cf-connecting-ip': visitor,
  });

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

    await exhaust(app, 'brute@oneprice.test', forwardedFor('203.0.113.1'));

    await attempt(app, 'brute@oneprice.test', forwardedFor('203.0.113.1')).expect(429);
    await attempt(app, 'brute@oneprice.test', forwardedFor('203.0.113.2')).expect(401);
  });

  it('ignores X-Forwarded-For when no proxy is trusted', async () => {
    app = await createTestApp();

    await exhaust(app, 'brute@oneprice.test', forwardedFor('203.0.113.1'));

    await attempt(app, 'brute@oneprice.test', forwardedFor('203.0.113.2')).expect(429);
  });

  it('tells visitors apart by CF-Connecting-IP when the peer is inside the Cloudflare ranges', async () => {
    app = await createTestApp({ config: { cloudflareIpRanges: LOOPBACK_AS_CLOUDFLARE } });

    await exhaust(app, 'brute@oneprice.test', viaCloudflare('198.51.100.1'));

    await attempt(app, 'brute@oneprice.test', viaCloudflare('198.51.100.1')).expect(429);
    await attempt(app, 'brute@oneprice.test', viaCloudflare('198.51.100.2')).expect(401);
  });

  it('keys a direct client outside the Cloudflare ranges on its real address, whatever it forges', async () => {
    app = await createTestApp({ config: { cloudflareIpRanges: CLOUDFLARE_IP_RANGES } });

    await exhaust(app, 'brute@oneprice.test', viaCloudflare('198.51.100.1'));

    await attempt(app, 'brute@oneprice.test', viaCloudflare('198.51.100.2')).expect(429);
    await attempt(app, 'brute@oneprice.test', forwardedFor('203.0.113.3')).expect(429);
  });

  it('ignores CF-Connecting-IP when the deployment does not trust it', async () => {
    app = await createTestApp({ config: { trustProxy: 1 } });
    const sameProxyHop = (visitor: string): Record<string, string> => ({
      'x-forwarded-for': '203.0.113.9',
      'cf-connecting-ip': visitor,
    });

    await exhaust(app, 'brute@oneprice.test', sameProxyHop('198.51.100.1'));

    await attempt(app, 'brute@oneprice.test', sameProxyHop('198.51.100.2')).expect(429);
  });

  describe('behind the BFF (TRUSTED_PROXY_RANGES)', () => {
    let captcha: FakeCaptchaVerifier;

    const startWith = async (config: {
      trustedProxyRanges: readonly string[];
      cloudflareIpRanges?: readonly string[];
    }): Promise<NestExpressApplication> => {
      captcha = new FakeCaptchaVerifier();
      return createTestApp({
        config,
        override: (builder) => builder.overrideProvider(CaptchaVerifier).useValue(captcha),
      });
    };

    it('keys a direct client on its socket address, whatever headers it forges', async () => {
      app = await startWith({
        trustedProxyRanges: ['192.0.2.0/24'],
        cloudflareIpRanges: CLOUDFLARE_IP_RANGES,
      });

      await exhaust(app, 'brute@oneprice.test', viaCloudflare('198.51.100.1'));

      await attempt(app, 'brute@oneprice.test', viaCloudflare('198.51.100.2')).expect(429);
      expect(captcha.challenges).toHaveLength(LOGIN_LIMIT);
      for (const { remoteIp } of captcha.challenges) {
        expect(remoteIp).toMatch(LOOPBACK);
      }
    });

    it('takes the visitor from X-Forwarded-For when the peer is the BFF', async () => {
      app = await startWith({ trustedProxyRanges: LOOPBACK_AS_BFF });

      await exhaust(app, 'brute@oneprice.test', forwardedFor('203.0.113.7'));

      await attempt(app, 'brute@oneprice.test', forwardedFor('203.0.113.7')).expect(429);
      await attempt(app, 'brute@oneprice.test', forwardedFor('203.0.113.8')).expect(401);
      expect(captcha.challenges[0]).toEqual({ token: TEST_CAPTCHA_TOKEN, remoteIp: '203.0.113.7' });
    });

    it('does not share the per-IP login counter between two visitors of the BFF', async () => {
      app = await startWith({ trustedProxyRanges: LOOPBACK_AS_BFF });

      for (let index = 0; index < LOGIN_IP_LIMIT; index += 1) {
        await attempt(app, `spray-${String(index)}@oneprice.test`, forwardedFor('203.0.113.7'));
      }

      await attempt(app, 'spray-last@oneprice.test', forwardedFor('203.0.113.7')).expect(429);
      await attempt(app, 'spray-last@oneprice.test', forwardedFor('203.0.113.8')).expect(401);
    });

    it('browser, Cloudflare, BFF, API: walks X-Forwarded-For and ignores what the visitor forged', async () => {
      app = await startWith({
        trustedProxyRanges: LOOPBACK_AS_BFF,
        cloudflareIpRanges: ['198.41.128.0/17'],
      });

      await attempt(app, 'brute@oneprice.test', {
        'x-forwarded-for': '6.6.6.6, 203.0.113.7, 198.41.128.5',
        'cf-connecting-ip': '6.6.6.6',
      }).expect(401);

      expect(captcha.challenges).toEqual([{ token: TEST_CAPTCHA_TOKEN, remoteIp: '203.0.113.7' }]);
    });

    it('browser, BFF, Cloudflare, API: skips CF-Connecting-IP when it names the BFF', async () => {
      app = await startWith({
        trustedProxyRanges: ['10.0.0.0/24'],
        cloudflareIpRanges: LOOPBACK_AS_CLOUDFLARE,
      });

      await exhaust(app, 'brute@oneprice.test', {
        'x-forwarded-for': '6.6.6.6, 203.0.113.7, 10.0.0.5',
        'cf-connecting-ip': '10.0.0.5',
      });

      await attempt(app, 'brute@oneprice.test', {
        'x-forwarded-for': '6.6.6.7, 203.0.113.7, 10.0.0.5',
        'cf-connecting-ip': '10.0.0.5',
      }).expect(429);
      await attempt(app, 'brute@oneprice.test', {
        'x-forwarded-for': '203.0.113.8, 10.0.0.5',
        'cf-connecting-ip': '10.0.0.5',
      }).expect(401);
      expect(captcha.challenges[0]).toEqual({ token: TEST_CAPTCHA_TOKEN, remoteIp: '203.0.113.7' });
    });
  });

  it('throttles before the captcha: a bot with rejected tokens still ends up with 429', async () => {
    const captcha = new FakeCaptchaVerifier();
    app = await createTestApp({
      override: (builder) => builder.overrideProvider(CaptchaVerifier).useValue(captcha),
    });

    const statuses: number[] = [];
    for (let index = 0; index <= LOGIN_LIMIT; index += 1) {
      statuses.push((await attempt(app, 'brute@oneprice.test', {}, 'bot-token')).status);
    }

    expect(statuses).toEqual([422, 422, 422, 422, 422, 429]);
    expect(captcha.challenges).toHaveLength(LOGIN_LIMIT);
  });

  it('sends the CF-Connecting-IP visitor to the captcha check behind Cloudflare', async () => {
    const captcha = new FakeCaptchaVerifier();
    app = await createTestApp({
      config: { cloudflareIpRanges: LOOPBACK_AS_CLOUDFLARE },
      override: (builder) => builder.overrideProvider(CaptchaVerifier).useValue(captcha),
    });

    await attempt(app, 'brute@oneprice.test', viaCloudflare('198.51.100.7')).expect(401);

    expect(captcha.challenges).toEqual([{ token: TEST_CAPTCHA_TOKEN, remoteIp: '198.51.100.7' }]);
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
