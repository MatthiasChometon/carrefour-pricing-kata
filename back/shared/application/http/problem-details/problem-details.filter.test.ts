import type { ArgumentsHost } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import type { DomainErrorExtensions } from '../../../domain/domain-error-extensions.type.ts';
import { DomainError } from '../../../domain/domain-error.ts';
import { RecordingErrorReporter } from '../../../testing/recording-error-reporter.ts';
import { ConstraintProblems } from './constraint-problems/constraint-problems.ts';
import { ProblemDetailsFilter } from './problem-details.filter.ts';

class DependencyDownError extends DomainError {
  readonly kind = 'unavailable';
  readonly code = 'dependency_down';
}

class HijackingError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'hijacking';

  override get extensions(): DomainErrorExtensions {
    // The type refuses these names; the cast stands for code that slipped past it.
    const hijacking = { status: 200, type: 'https://evil.example', errors: [], productIds: [7] };
    return hijacking as unknown as DomainErrorExtensions;
  }
}

type Sent = { status: number; body: Record<string, unknown>; headers: Record<string, string> };

const send = (exception: unknown, reporter = new RecordingErrorReporter()): Sent => {
  const sent: Sent = { status: 0, body: {}, headers: {} };
  const response = {
    setHeader: (name: string, value: string): void => {
      sent.headers[name] = value;
    },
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
  const request = { method: 'POST', path: '/quotes', headers: {}, id: 'req-1' };
  const host = {
    switchToHttp: () => ({
      getRequest: (): Request => request as unknown as Request,
      getResponse: (): Response => response as unknown as Response,
    }),
  } as unknown as ArgumentsHost;

  new ProblemDetailsFilter(reporter, new ConstraintProblems()).catch(exception, host);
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

  it('tells the client when to retry a dependency that is unavailable', () => {
    const { status, headers } = send(new DependencyDownError('Down.'));

    expect(status).toBe(503);
    expect(headers['Retry-After']).toBe('30');
  });

  it('sends no Retry-After on other errors', () => {
    expect(send(new HijackingError('Hijacked.')).headers).not.toHaveProperty('Retry-After');
  });

  it('reports an unexpected error with the id the problem carries as correlationId', () => {
    const reporter = new RecordingErrorReporter();
    const bug = new TypeError('cannot read price of undefined');

    const { status, body } = send(bug, reporter);

    expect(status).toBe(500);
    expect(reporter.reports).toEqual([
      { error: bug, context: { requestId: 'req-1', method: 'POST', path: '/quotes' } },
    ]);
    expect(body['correlationId']).toBe('req-1');
  });

  it('does not report a domain error', () => {
    const reporter = new RecordingErrorReporter();

    send(new HijackingError('Hijacked.'), reporter);

    expect(reporter.reports).toEqual([]);
  });
});
