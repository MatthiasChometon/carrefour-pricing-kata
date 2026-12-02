/**
 * The members of a node-postgres `DatabaseError` the HTTP layer relies on. Checked structurally:
 * the application layer does not import the driver.
 */
export type PostgresError = Error & {
  code: string;
  severity: string;
  constraint?: string;
};

export const isPostgresError = (error: unknown): error is PostgresError =>
  error instanceof Error &&
  'code' in error &&
  typeof error.code === 'string' &&
  'severity' in error &&
  typeof error.severity === 'string';
