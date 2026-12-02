import type { ProblemDetails } from './problem-details.type.ts';

/** Members the problem document owns; an extension never carries one of these names. */
export type ReservedProblemMember = keyof ProblemDetails;
