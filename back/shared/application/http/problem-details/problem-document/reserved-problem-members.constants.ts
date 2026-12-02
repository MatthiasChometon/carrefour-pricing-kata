import type { ReservedProblemMember } from './reserved-problem-member.type.ts';

/** Runtime list of `ReservedProblemMember`: the filter drops extensions with these names. */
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
