import { describe, expect, it } from 'vitest';
import { BFF_PROBLEM_CODES, type Problem } from '@/shared/api/problem';
import { ruleProblemToFormErrors } from './rule-problem';

const problem = (overrides: Partial<Problem>): Problem => ({
  status: 422,
  title: 'Unprocessable Entity',
  detail: 'Refused.',
  ...overrides,
});

describe('ruleProblemToFormErrors', () => {
  it.each([
    ['name_blank', 'name', 'nameBlank'],
    ['percentage_too_precise', 'percentageOff', 'percentageTooPrecise'],
    ['amount_not_positive', 'amountOff', 'amountNotPositive'],
    ['single_target', 'productId', 'targetInvalid'],
    ['validity_end_past', 'validUntil', 'validityEndPast'],
    ['windows_overlap', 'windows', 'windowsOverlap'],
    ['unknown_segment', 'segmentCode', 'segmentUnknown'],
    ['unknown_product', 'productId', 'productUnknown'],
    ['unknown_category', 'categoryId', 'categoryUnknown'],
  ])('puts the violation %s on the field %s', (code, field, error) => {
    expect(ruleProblemToFormErrors(problem({ code, correlationId: 'req-7' }))).toEqual({
      fieldErrors: { [field]: error },
      formError: 'invalid',
      reference: 'req-7',
    });
  });

  it('maps the request fields of a 400, nested paths included', () => {
    const outcome = ruleProblemToFormErrors(
      problem({
        status: 400,
        errors: [
          { field: 'amountOffCents', message: 'amountOffCents must be a number' },
          { field: 'timeWindows.0.endsAt', message: 'endsAt must be a string' },
          { field: 'unknownField', message: 'should not exist' },
        ],
      }),
    );

    expect(outcome).toEqual({
      fieldErrors: { amountOff: 'invalidValue', windows: 'invalidValue' },
      formError: 'invalid',
    });
  });

  it.each([
    ['stale_version', 409, 'conflict'],
    ['pricing_rule_frozen', 409, 'frozen'],
    ['archived_rule_immutable', 409, 'archived'],
    ['pricing_rule_not_found', 404, 'notFound'],
    [BFF_PROBLEM_CODES.unreachable, 503, 'unavailable'],
  ])('turns the code %s into a form error', (code, status, formError) => {
    expect(ruleProblemToFormErrors(problem({ code, status }))).toEqual({
      fieldErrors: {},
      formError,
    });
  });

  it('refuses a forbidden save as such', () => {
    expect(ruleProblemToFormErrors(problem({ status: 403 })).formError).toBe('forbidden');
  });

  it('keeps the API words for a refusal it cannot place, like a missing target', () => {
    expect(
      ruleProblemToFormErrors(problem({ detail: 'The targeted product does not exist.' })),
    ).toEqual({
      fieldErrors: {},
      formError: 'rejected',
      detail: 'The targeted product does not exist.',
    });
  });
});
