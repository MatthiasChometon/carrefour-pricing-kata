import { z } from 'zod';
import type { ProblemCode } from './problem-code';

/** A field-level validation message, as listed in a 400 problem. */
export type FieldError = { field: string; message: string };

/** An RFC 9457 problem the API answered, or one the BFF made up when the API could not answer. */
export type Problem = {
  status: number;
  title: string;
  detail: string;
  code?: string;
  correlationId?: string;
  errors?: FieldError[];
};

/** Codes the BFF itself uses when the API answer is unusable (listed in `PROBLEM_CODES`). */
export const BFF_PROBLEM_CODES = {
  unreachable: 'api_unreachable',
  unexpectedBody: 'unexpected_api_response',
} as const satisfies Record<string, ProblemCode>;

const problemBodySchema = z.object({
  title: z.string(),
  detail: z.string(),
  code: z.string().optional(),
  correlationId: z.string().optional(),
  errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
});

/**
 * Reads an error answer of the API. The HTTP status always wins over the body's `status` member;
 * a body that is not a problem document still gives a problem, flagged `unexpected_api_response`.
 */
export const toProblem = (status: number, body: unknown): Problem => {
  const parsed = problemBodySchema.safeParse(body);
  if (!parsed.success) {
    return {
      status,
      title: 'Unexpected API response',
      detail: `The API answered ${status} without a problem document.`,
      code: BFF_PROBLEM_CODES.unexpectedBody,
    };
  }
  const { title, detail, code, correlationId, errors } = parsed.data;
  return {
    status,
    title,
    detail,
    ...(code === undefined ? {} : { code }),
    ...(correlationId === undefined ? {} : { correlationId }),
    ...(errors === undefined ? {} : { errors }),
  };
};

/** The problem of a request that never got an answer (API down, DNS failure, timeout). */
export const unreachableProblem = (): Problem => ({
  status: 503,
  title: 'Service Unavailable',
  detail: 'The pricing API could not be reached.',
  code: BFF_PROBLEM_CODES.unreachable,
});
