import { HttpStatus } from '@nestjs/common';
import type { ConstraintProblems } from '../constraint-problems/constraint-problems.ts';
import type { ProblemDraft } from '../problem-document/problem-details.type.ts';
import { POSTGRES_ERROR_CODES } from './postgres-error-codes.constants.ts';
import type { PostgresError } from './postgres-error.type.ts';

/** Maps a constraint violation or an out-of-range number to 409/422; any other database error is left to the 500 path. */
export const mapPostgresError = (
  error: PostgresError,
  constraints: ConstraintProblems,
): ProblemDraft | undefined => {
  switch (error.code) {
    case POSTGRES_ERROR_CODES.uniqueViolation:
      return {
        status: HttpStatus.CONFLICT,
        detail:
          constraints.find(error.constraint)?.detail ??
          'The resource conflicts with existing data.',
      };
    case POSTGRES_ERROR_CODES.foreignKeyViolation:
    case POSTGRES_ERROR_CODES.checkViolation:
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        ...integrityProblem(constraints, error.constraint),
      };
    case POSTGRES_ERROR_CODES.numericValueOutOfRange:
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        detail: 'A number is too large to be stored.',
      };
    default:
      return undefined;
  }
};

/** Only the constraints with a stable code get the key, so the others keep their exact shape. */
const integrityProblem = (
  constraints: ConstraintProblems,
  constraint: string | undefined,
): { detail: string; code?: string } => {
  const problem = constraints.find(constraint);
  const detail = problem?.detail ?? 'The request breaks a data integrity rule.';
  return problem?.code === undefined ? { detail } : { detail, code: problem.code };
};
