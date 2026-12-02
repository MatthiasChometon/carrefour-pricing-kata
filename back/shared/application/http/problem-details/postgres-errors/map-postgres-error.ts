import { HttpStatus } from '@nestjs/common';
import { CONSTRAINT_CODES } from './constraint-codes.constants.ts';
import { CONSTRAINT_MESSAGES } from './constraint-messages.constants.ts';
import { POSTGRES_ERROR_CODES } from './postgres-error-codes.constants.ts';
import type { PostgresError } from './postgres-error.type.ts';
import type { ProblemDraft } from '../problem-document/problem-details.type.ts';

/** Maps a constraint violation or an out-of-range number to 409/422; any other database error is left to the 500 path. */
export const mapPostgresError = (error: PostgresError): ProblemDraft | undefined => {
  switch (error.code) {
    case POSTGRES_ERROR_CODES.uniqueViolation:
      return {
        status: HttpStatus.CONFLICT,
        detail: messageFor(error, 'The resource conflicts with existing data.'),
      };
    case POSTGRES_ERROR_CODES.foreignKeyViolation:
    case POSTGRES_ERROR_CODES.checkViolation:
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        detail: messageFor(error, 'The request breaks a data integrity rule.'),
        ...codeFor(error),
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

const messageFor = (error: PostgresError, fallback: string): string =>
  (error.constraint === undefined ? undefined : CONSTRAINT_MESSAGES[error.constraint]) ?? fallback;

/** Only the constraints with a stable code get the key, so the others keep their exact shape. */
const codeFor = (error: PostgresError): { code?: string } => {
  const code = error.constraint === undefined ? undefined : CONSTRAINT_CODES[error.constraint];
  return code === undefined ? {} : { code };
};
