import { describe, expect, it } from 'vitest';
import { BFF_PROBLEM_CODES, toProblem, unreachableProblem } from './problem';

describe('toProblem', () => {
  it('keeps the members of a problem document, with the HTTP status', () => {
    const body = {
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      detail: 'The request is invalid.',
      instance: '/auth/token',
      correlationId: 'req-1',
      errors: [{ field: 'email', message: 'email must be an email' }],
    };

    expect(toProblem(400, body)).toEqual({
      status: 400,
      title: 'Bad Request',
      detail: 'The request is invalid.',
      correlationId: 'req-1',
      errors: [{ field: 'email', message: 'email must be an email' }],
    });
  });

  it('keeps the business code of a problem', () => {
    const body = { title: 'Unprocessable', detail: 'x', status: 422, code: 'unknown_segment' };

    expect(toProblem(422, body)).toMatchObject({ status: 422, code: 'unknown_segment' });
  });

  it('trusts the HTTP status over the status member', () => {
    expect(toProblem(401, { title: 'Unauthorized', detail: 'x', status: 200 }).status).toBe(401);
  });

  it.each([
    ['no body', undefined],
    ['a text body', 'Bad gateway'],
    ['a JSON body without title', { message: 'boom' }],
  ])('flags %s as an unexpected response', (_label, body) => {
    expect(toProblem(502, body)).toEqual({
      status: 502,
      title: 'Unexpected API response',
      detail: 'The API answered 502 without a problem document.',
      code: BFF_PROBLEM_CODES.unexpectedBody,
    });
  });
});

describe('unreachableProblem', () => {
  it('is a 503 with its own code', () => {
    expect(unreachableProblem()).toMatchObject({
      status: 503,
      code: BFF_PROBLEM_CODES.unreachable,
    });
  });
});
