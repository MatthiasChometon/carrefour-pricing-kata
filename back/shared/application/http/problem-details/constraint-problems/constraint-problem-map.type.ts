import type { ConstraintProblem } from './constraint-problem.type.ts';

/** The problems of one slice's named constraints, keyed by constraint name. */
export type ConstraintProblemMap = Readonly<Record<string, ConstraintProblem>>;
