import { describe, expect, it } from 'vitest';
import { BFF_PROBLEM_CODES } from './problem';
import { toApiResult } from './to-api-result';

const emptyResponse = (status: number): Response => new Response(null, { status });

describe('toApiResult', () => {
  it('returns the data of a successful call', async () => {
    const result = await toApiResult(() =>
      Promise.resolve({ data: { id: 1 }, response: emptyResponse(200) }),
    );

    expect(result).toEqual({ ok: true, data: { id: 1 } });
  });

  it('takes a 204 as a success without data', async () => {
    const result = await toApiResult(() => Promise.resolve({ response: emptyResponse(204) }));

    expect(result).toEqual({ ok: true, data: undefined });
  });

  it('maps an error answer to its problem', async () => {
    const error = { title: 'Unauthorized', detail: 'Invalid email or password.', status: 401 };

    const result = await toApiResult(() =>
      Promise.resolve({ error, response: emptyResponse(401) }),
    );

    expect(result).toEqual({
      ok: false,
      problem: { status: 401, title: 'Unauthorized', detail: 'Invalid email or password.' },
    });
  });

  it('maps a network failure to an unreachable problem', async () => {
    const result = await toApiResult(() => Promise.reject(new TypeError('fetch failed')));

    expect(result).toMatchObject({ ok: false, problem: { code: BFF_PROBLEM_CODES.unreachable } });
  });
});
