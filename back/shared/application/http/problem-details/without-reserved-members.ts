import type { ProblemExtensions } from './problem-details.type.ts';
import { RESERVED_PROBLEM_MEMBERS } from './reserved-problem-members.constants.ts';

/** Drops any extension named like a standard member, so it can never overwrite one. */
export const withoutReservedMembers = (extensions: ProblemExtensions = {}): ProblemExtensions =>
  Object.fromEntries(
    Object.entries(extensions).filter(([name]) => !RESERVED_PROBLEM_MEMBERS.has(name)),
  );
