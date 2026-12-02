import type { ArgumentsHost } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import type { DomainErrorExtensions } from '../../../domain/domain-error-extensions.type.ts';
import { DomainError } from '../../../domain/domain-error.ts';
import { ProblemDetailsFilter } from './problem-details.filter.ts';

class HijackingError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'hijacking';

  override get extensions(): DomainErrorExtensions {
    // @ts-expect-error -- a reserved name is a compile error; the filter must also drop it.
    return { status: 200, type: 'https://evil.example', errors: [], productIds: [7] };
  }
}

type Sent = { status: number; body: Record<string, unknown> };

const send = (exception: unknown): Sent => {
  const sent: Sent = { status: 0, body: {} };
  const response = {
    setHeader: (): void => undefined,
    status(code: number) {
      sent.status = code;
      return this;
    },
    type() {
      return this;
    },
    send(body: string) {
      sent.body = JSON.parse(body) as Record<string, unknown>;
      return this;
    },
  };
  const request = { path: '/quotes', headers: {}, id: 'req-1' };
  const host = {
    switchToHttp: () => ({
      getRequest: (): Request => request as unknown as Request,
      getResponse: (): Response => response as unknown as Response,
    }),
  } as unknown as ArgumentsHost;

  new ProblemDetailsFilter().catch(exception, host);
  return sent;
};

describe('ProblemDetailsFilter', () => {
  it('drops extensions named like a standard member and keeps the others', () => {
    const { status, body } = send(new HijackingError('Hijacked.'));

    expect(status).toBe(422);
    expect(body).toEqual({
      type: 'about:blank',
      title: 'Unprocessable Entity',
      status: 422,
      detail: 'Hijacked.',
      instance: '/quotes',
      correlationId: 'req-1',
      code: 'hijacking',
      productIds: [7],
    });
  });
});
