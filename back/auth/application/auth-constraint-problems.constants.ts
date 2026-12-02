import type { ConstraintProblemMap } from '../../shared/application/http/problem-details/constraint-problems/constraint-problem-map.type.ts';

/** The auth constraints a client can trip over, registered by AuthModule. */
export const AUTH_CONSTRAINT_PROBLEMS: ConstraintProblemMap = {
  app_user_email_uq: { detail: 'A user with this email already exists.' },
};
