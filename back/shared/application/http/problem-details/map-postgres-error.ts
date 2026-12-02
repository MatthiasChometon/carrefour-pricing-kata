import { HttpStatus } from '@nestjs/common';
import { CONSTRAINT_MESSAGES } from './constraint-messages.constants.ts';
import type { PostgresError } from './postgres-error.type.ts';
import type { ProblemDraft } from './problem-details.type.ts';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const CHECK_VIOLATION = '23514';
const NUMERIC_VALUE_OUT_OF_RANGE = '22003';

/** Maps a constraint violation or an out-of-range number to 409/422; any other database error is left to the 500 path. */
export const mapPostgresError = (error: PostgresError): ProblemDraft | undefined => {
  switch (error.code) {
    case UNIQUE_VIOLATION:
      return {
        status: HttpStatus.CONFLICT,
        detail: messageFor(error, 'The resource conflicts with existing data.'),
      };
    case FOREIGN_KEY_VIOLATION:
    case CHECK_VIOLATION:
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        detail: messageFor(error, 'The request breaks a data integrity rule.'),
      };
    case NUMERIC_VALUE_OUT_OF_RANGE:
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
