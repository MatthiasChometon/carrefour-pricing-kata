/**
 * How a violated database constraint reads to a client: a message and, when the client fixes it by
 * changing one field, a stable problem `code` the back-office places on that field.
 */
export type ConstraintProblem = {
  readonly detail: string;
  readonly code?: string;
};
