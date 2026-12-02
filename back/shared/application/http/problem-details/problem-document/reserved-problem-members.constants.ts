import type { ReservedProblemMember } from '../../../../domain/reserved-problem-member.type.ts';

/** Runtime twin of `ReservedProblemMember`, for extensions that escaped the type check. */
export const RESERVED_PROBLEM_MEMBERS: ReadonlySet<string> = new Set<ReservedProblemMember>([
  'type',
  'title',
  'status',
  'detail',
  'instance',
  'code',
  'correlationId',
  'errors',
]);
