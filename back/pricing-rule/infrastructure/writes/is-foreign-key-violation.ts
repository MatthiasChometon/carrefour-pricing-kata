const FOREIGN_KEY_VIOLATION = '23503';

/** A PostgreSQL error raised because a row still referred to the one being deleted. */
export const isForeignKeyViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === FOREIGN_KEY_VIOLATION;
