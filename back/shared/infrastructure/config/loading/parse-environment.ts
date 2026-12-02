import type { z } from 'zod';
import { InvalidConfigError } from './invalid-config.error.ts';

/** Reads one section of the configuration; every problem is reported, not only the first. */
export const parseEnvironment = <T>(schema: z.ZodType<T>, environment: NodeJS.ProcessEnv): T => {
  const parsed = schema.safeParse(environment);
  if (!parsed.success) {
    throw new InvalidConfigError(
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  return parsed.data;
};
