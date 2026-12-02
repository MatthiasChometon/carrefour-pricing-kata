import { Global, Module } from '@nestjs/common';
import { ConstraintProblems } from './constraint-problems.ts';

/** One registry per application: slice modules fill it, the problem-details filter reads it. */
@Global()
@Module({
  providers: [
    { provide: ConstraintProblems, useFactory: (): ConstraintProblems => new ConstraintProblems() },
  ],
  exports: [ConstraintProblems],
})
export class ConstraintProblemsModule {}
