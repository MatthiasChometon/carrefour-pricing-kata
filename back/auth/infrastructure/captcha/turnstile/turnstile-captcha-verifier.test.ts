import { describe, expect, it } from 'vitest';
import { TurnstileCaptchaVerifier } from './turnstile-captcha-verifier.ts';
import { TURNSTILE_SITEVERIFY_URL } from './turnstile.constants.ts';

const SECRET = '1x0000000000000000000000000000000AA';

type Call = { url: string; init: RequestInit };

/** A fetch that records its calls and answers what the test decides, with no network. */
const fakeFetch = (
  answer: (init: RequestInit) => Promise<Response>,
): { fetch: typeof fetch; calls: Call[] } => {
  const calls: Call[] = [];
  const fetchStub: typeof fetch = (input, init = {}) => {
    calls.push({ url: input instanceof Request ? input.url : input.toString(), init });
    return answer(init);
  };
  return { fetch: fetchStub, calls };
};

/** The JSON body of the first siteverify call. */
const sentBody = (calls: readonly Call[]): unknown => {
  const body = calls[0]?.init.body;
  return JSON.parse(typeof body === 'string' ? body : 'null');
};

const json = (body: unknown, status = 200): Promise<Response> =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );

const verifierWith = (
  fetchStub: typeof fetch,
  { timeoutMs = 3_000, expectedHostnames = [] as readonly string[] } = {},
): TurnstileCaptchaVerifier =>
  new TurnstileCaptchaVerifier({
    secretKey: SECRET,
    expectedHostnames,
    fetch: fetchStub,
    timeoutMs,
  });

/** A real secret's answer to a token solved on the login widget of oneprice.example.com. */
const solved = (overrides: Record<string, unknown> = {}): Promise<Response> =>
  json({
    success: true,
    'error-codes': [],
    hostname: 'oneprice.example.com',
    action: 'login',
    ...overrides,
  });

const challenge = { token: 'visitor-token', remoteIp: '198.51.100.7' };

describe('TurnstileCaptchaVerifier', () => {
  it('posts the secret, the token and the client IP to siteverify', async () => {
    const { fetch, calls } = fakeFetch(() => solved());

    const verdict = await verifierWith(fetch).verify(challenge);

    expect(verdict).toEqual({ outcome: 'passed' });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(TURNSTILE_SITEVERIFY_URL);
    expect(calls[0]?.init.method).toBe('POST');
    expect(sentBody(calls)).toEqual({
      secret: SECRET,
      response: 'visitor-token',
      remoteip: '198.51.100.7',
    });
  });

  it('passes a token solved on an allowed host by the login widget', async () => {
    const { fetch } = fakeFetch(() => solved());

    const verifier = verifierWith(fetch, { expectedHostnames: ['oneprice.example.com'] });

    expect(await verifier.verify(challenge)).toEqual({ outcome: 'passed' });
  });

  it('rejects a token solved on a host outside the allow-list', async () => {
    const { fetch } = fakeFetch(() => solved({ hostname: 'phishing.example.net' }));

    const verifier = verifierWith(fetch, { expectedHostnames: ['oneprice.example.com'] });

    expect(await verifier.verify(challenge)).toEqual({
      outcome: 'rejected',
      reasons: ['hostname-mismatch'],
    });
  });

  it('skips the host check when no allow-list is configured', async () => {
    const { fetch } = fakeFetch(() => solved({ hostname: 'anywhere.example.net' }));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({ outcome: 'passed' });
  });

  it('rejects a token from another widget', async () => {
    const { fetch } = fakeFetch(() => solved({ action: 'signup' }));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({
      outcome: 'rejected',
      reasons: ['action-mismatch'],
    });
  });

  it('is unavailable, not rejected, when a real secret answers without an action', async () => {
    const { fetch } = fakeFetch(() => solved({ action: undefined }));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({
      outcome: 'unavailable',
      reason: 'siteverify success without an action: set the widget action',
    });
  });

  it("does not expect an action from Cloudflare's test secrets, which send none", async () => {
    const { fetch } = fakeFetch(() =>
      solved({ action: undefined, metadata: { result_with_testing_key: true } }),
    );

    expect(await verifierWith(fetch).verify(challenge)).toEqual({ outcome: 'passed' });
  });

  it('leaves remoteip out when the client IP is unknown', async () => {
    const { fetch, calls } = fakeFetch(() => solved());

    await verifierWith(fetch).verify({ token: 'visitor-token', remoteIp: undefined });

    expect(sentBody(calls)).not.toHaveProperty('remoteip');
  });

  it.each(['invalid-input-response', 'timeout-or-duplicate', 'missing-input-response'])(
    'rejects the token on %s',
    async (code) => {
      const { fetch } = fakeFetch(() => json({ success: false, 'error-codes': [code] }));

      expect(await verifierWith(fetch).verify(challenge)).toEqual({
        outcome: 'rejected',
        reasons: [code],
      });
    },
  );

  it.each(['invalid-input-secret', 'missing-input-secret', 'bad-request', 'internal-error'])(
    'is unavailable, not rejected, on the server-side code %s',
    async (code) => {
      const { fetch } = fakeFetch(() => json({ success: false, 'error-codes': [code] }));

      expect(await verifierWith(fetch).verify(challenge)).toMatchObject({
        outcome: 'unavailable',
      });
    },
  );

  it('is unavailable when Cloudflare answers an HTTP error', async () => {
    const { fetch } = fakeFetch(() => json({ success: true }, 502));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({
      outcome: 'unavailable',
      reason: 'siteverify answered HTTP 502',
    });
  });

  it('is unavailable when Cloudflare cannot be reached', async () => {
    const { fetch } = fakeFetch(() => Promise.reject(new TypeError('fetch failed')));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({
      outcome: 'unavailable',
      reason: 'siteverify unreachable (TypeError)',
    });
  });

  it('gives up after the timeout and fails closed', async () => {
    const { fetch } = fakeFetch(
      (init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            const reason: unknown = init.signal?.reason;
            reject(reason instanceof Error ? reason : new Error('aborted'));
          });
        }),
    );

    const verdict = await verifierWith(fetch, { timeoutMs: 20 }).verify(challenge);

    expect(verdict).toEqual({ outcome: 'unavailable', reason: 'siteverify timed out' });
  });

  it('is unavailable on a malformed JSON body', async () => {
    const { fetch } = fakeFetch(() => Promise.resolve(new Response('<html>oops</html>')));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({
      outcome: 'unavailable',
      reason: 'siteverify answered malformed JSON',
    });
  });

  it('is unavailable on a JSON body without a boolean success', async () => {
    const { fetch } = fakeFetch(() => json({ success: 'yes' }));

    expect(await verifierWith(fetch).verify(challenge)).toEqual({
      outcome: 'unavailable',
      reason: 'unexpected siteverify response',
    });
  });
});
