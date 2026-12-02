import type { z } from 'zod';

/** Thrown at startup when the environment is invalid; lists every faulty variable, never a value. */
export class EnvError extends Error {
  override readonly name = 'EnvError';

  constructor(scope: 'server' | 'public', issues: readonly z.core.$ZodIssue[]) {
    const lines = issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    super(`Invalid ${scope} environment:\n${lines.join('\n')}`);
  }
}
