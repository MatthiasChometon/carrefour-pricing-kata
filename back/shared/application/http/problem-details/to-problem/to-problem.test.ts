import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../../domain/domain-error.ts';
import { RequestValidationException } from '../../validation/request-validation.exception.ts';
import { ConstraintProblems } from '../constraint-problems/constraint-problems.ts';
import { INTERNAL_ERROR_DETAIL } from './internal-error.constants.ts';
import type { ProblemDraft } from '../problem-document/problem-details.type.ts';
import { toProblem as mapToProblem } from './to-problem.ts';

class RuleAlreadyArchivedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'rule_already_archived';
}

const postgresError = (code: string, constraint?: string): Error =>
  Object.assign(
    new Error(`duplicate key value violates unique constraint "${String(constraint)}"`),
    {
      code,
      severity: 'ERROR',
      constraint,
    },
  );

/** Constraints as a slice would register them: shared names none of its own. */
const constraints = new ConstraintProblems();
constraints.register({
  product_ean_uq: { detail: 'A product with this EAN already exists.' },
  pricing_rule_period_ck: { detail: 'The end of the validity period must be after its start.' },
  pricing_rule_product_fk: {
    detail: 'The targeted product does not exist.',
    code: 'unknown_product',
  },
  pricing_rule_category_fk: {
    detail: 'The targeted category does not exist.',
    code: 'unknown_category',
  },
  pricing_rule_segment_fk: {
    detail: 'The customer segment does not exist.',
    code: 'unknown_segment',
  },
});

const toProblem = (exception: unknown): ProblemDraft => mapToProblem(exception, constraints);

describe('toProblem', () => {
  it('maps a domain error to the status of its kind, keeping its message and code', () => {
    const problem = toProblem(new RuleAlreadyArchivedError('The rule is already archived.'));

    expect(problem).toEqual({
      status: 409,
      detail: 'The rule is already archived.',
      code: 'rule_already_archived',
    });
  });

  it('carries the extensions of a domain error that has some', () => {
    class UnknownThingsError extends DomainError {
      readonly kind = 'unprocessable';
      readonly code = 'unknown_things';

      override get extensions(): Readonly<Record<string, unknown>> {
        return { thingIds: [4, 2] };
      }
    }

    const problem = toProblem(new UnknownThingsError('No thing has the id 4, 2.'));

    expect(problem).toEqual({
      status: 422,
      detail: 'No thing has the id 4, 2.',
      code: 'unknown_things',
      extensions: { thingIds: [4, 2] },
    });
  });

  it('lists the invalid fields of a rejected request', () => {
    const problem = toProblem(
      new RequestValidationException([{ field: 'email', message: 'email must be an email' }]),
    );

    expect(problem).toEqual({
      status: 400,
      detail: 'The request is invalid.',
      errors: [{ field: 'email', message: 'email must be an email' }],
    });
  });

  it('keeps the message of an HTTP exception', () => {
    expect(toProblem(new NotFoundException('No such rule.'))).toEqual({
      status: 404,
      detail: 'No such rule.',
    });
    expect(toProblem(new BadRequestException())).toEqual({ status: 400, detail: 'Bad Request' });
  });

  it('keeps a 503 message, which is about availability rather than internals', () => {
    const problem = toProblem(new ServiceUnavailableException('The database is unreachable.'));

    expect(problem).toEqual({ status: 503, detail: 'The database is unreachable.' });
  });

  it('turns a throttling rejection into a 429 without internals', () => {
    expect(toProblem(new ThrottlerException())).toEqual({
      status: 429,
      detail: 'Too many requests, retry later.',
    });
  });

  it.each([
    ['23505', 'product_ean_uq', 409, 'A product with this EAN already exists.'],
    ['23505', 'unknown_uq', 409, 'The resource conflicts with existing data.'],
    ['23503', 'unknown_fk', 422, 'The request breaks a data integrity rule.'],
    [
      '23514',
      'pricing_rule_period_ck',
      422,
      'The end of the validity period must be after its start.',
    ],
    ['23514', undefined, 422, 'The request breaks a data integrity rule.'],
    ['22003', undefined, 422, 'A number is too large to be stored.'],
  ])('maps SQLSTATE %s on %s to %i with a readable message', (code, constraint, status, detail) => {
    expect(toProblem(postgresError(code, constraint))).toEqual({ status, detail });
  });

  it.each([
    ['pricing_rule_product_fk', 'unknown_product', 'The targeted product does not exist.'],
    ['pricing_rule_category_fk', 'unknown_category', 'The targeted category does not exist.'],
    ['pricing_rule_segment_fk', 'unknown_segment', 'The customer segment does not exist.'],
  ])('gives the missing reference of %s the stable code %s', (constraint, code, detail) => {
    expect(toProblem(postgresError('23503', constraint))).toEqual({ status: 422, detail, code });
  });

  it('hides any other database error behind a 500', () => {
    const problem = toProblem(postgresError('57P01'));

    expect(problem).toEqual({ status: 500, detail: INTERNAL_ERROR_DETAIL });
  });

  it('answers 400 or 413 for an unreadable body', () => {
    const malformed = Object.assign(new Error('Unexpected end of JSON input'), {
      type: 'entity.parse.failed',
      status: 400,
      expose: true,
    });
    const tooLarge = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
      expose: true,
    });

    expect(toProblem(malformed)).toEqual({
      status: 400,
      detail: 'The request body is not valid JSON.',
    });
    expect(toProblem(tooLarge)).toEqual({ status: 413, detail: 'The request body is too large.' });
  });

  it.each([
    ['an unexpected error', new Error('connect ECONNREFUSED 10.0.0.12:5432')],
    ['a thrown string', 'secret value'],
    ['undefined', undefined],
  ])('hides %s behind a generic 500', (_label, thrown) => {
    expect(toProblem(thrown)).toEqual({ status: 500, detail: INTERNAL_ERROR_DETAIL });
  });
});
