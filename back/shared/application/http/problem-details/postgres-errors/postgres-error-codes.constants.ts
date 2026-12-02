/**
 * The PostgreSQL SQLSTATE codes OnePrice reacts to. They live beside the HTTP error mapping, their
 * main reader: an application file cannot import `infrastructure/`, while a repository may import
 * this file (ADR 0024).
 */
export const POSTGRES_ERROR_CODES = {
  uniqueViolation: '23505',
  foreignKeyViolation: '23503',
  checkViolation: '23514',
  numericValueOutOfRange: '22003',
} as const;
