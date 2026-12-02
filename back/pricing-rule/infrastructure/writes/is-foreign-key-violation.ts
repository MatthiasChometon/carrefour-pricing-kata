import { POSTGRES_ERROR_CODES } from '../../../shared/application/http/problem-details/postgres-errors/postgres-error-codes.constants.ts';

/** A PostgreSQL error raised because a row still referred to the one being deleted. */
export const isForeignKeyViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === POSTGRES_ERROR_CODES.foreignKeyViolation;
