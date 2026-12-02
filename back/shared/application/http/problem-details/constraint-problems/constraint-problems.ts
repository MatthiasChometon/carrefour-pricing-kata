import type { ConstraintProblemMap } from './constraint-problem-map.type.ts';
import type { ConstraintProblem } from './constraint-problem.type.ts';

/**
 * Registry of the database constraints a client can trip over. Each slice registers the
 * constraints of its own tables when its module starts (Nest has no multi-provider), so `shared`
 * names none of them. Constraint names never reach the client.
 */
export class ConstraintProblems {
  private readonly byConstraint = new Map<string, ConstraintProblem>();

  register(problems: ConstraintProblemMap): void {
    for (const [constraint, problem] of Object.entries(problems)) {
      if (this.byConstraint.has(constraint)) {
        throw new Error(`Constraint ${constraint} is registered twice.`);
      }
      this.byConstraint.set(constraint, problem);
    }
  }

  find(constraint: string | undefined): ConstraintProblem | undefined {
    return constraint === undefined ? undefined : this.byConstraint.get(constraint);
  }
}
