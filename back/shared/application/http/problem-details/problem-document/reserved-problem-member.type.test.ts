import { describe, expectTypeOf, it } from 'vitest';
import type { DomainErrorExtensions } from '../../../../domain/domain-error-extensions.type.ts';
import type { ReservedErrorMember } from '../../../../domain/reserved-error-member.type.ts';
import type { ReservedProblemMember } from './reserved-problem-member.type.ts';

describe('the reserved member names', () => {
  it('are the same for the domain errors and the problem document', () => {
    expectTypeOf<ReservedErrorMember>().toEqualTypeOf<ReservedProblemMember>();
  });

  it('are refused as extensions of a domain error at compile time', () => {
    expectTypeOf({ productIds: [1] }).toExtend<DomainErrorExtensions>();
    expectTypeOf({ status: 500 }).not.toExtend<DomainErrorExtensions>();
  });
});
