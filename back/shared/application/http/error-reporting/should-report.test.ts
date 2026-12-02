import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../domain/domain-error.ts';
import type { DomainErrorKind } from '../../../domain/domain-error-kind.type.ts';
import { shouldReport } from './should-report.ts';

class ExampleDomainError extends DomainError {
  readonly code = 'example';

  constructor(readonly kind: DomainErrorKind) {
    super('A business rule said no.');
  }
}

describe('shouldReport', () => {
  it('reports an unexpected error answered with 500', () => {
    expect(shouldReport(new TypeError('cannot read x of undefined'), 500)).toBe(true);
  });

  it('reports a thrown non-Error value answered with 500', () => {
    expect(shouldReport('boom', 500)).toBe(true);
  });

  it('does not report client errors', () => {
    expect(shouldReport(new ExampleDomainError('unauthenticated'), 401)).toBe(false);
    expect(shouldReport(new BadRequestException(), 400)).toBe(false);
    expect(shouldReport(new NotFoundException(), 404)).toBe(false);
    expect(shouldReport(new Error('mapped constraint violation'), 409)).toBe(false);
  });

  it('does not report a deliberate 5xx answer', () => {
    expect(shouldReport(new ExampleDomainError('unavailable'), 503)).toBe(false);
    expect(shouldReport(new ServiceUnavailableException('database down'), 503)).toBe(false);
  });
});
