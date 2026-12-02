import type { FieldError } from './field-error.type.ts';

/** RFC 9457 Problem Details, plus the extension members used by OnePrice. */
export type ProblemDetails = {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  correlationId: string;
  code?: string;
  errors?: FieldError[];
};

/** Extension members of one error (RFC 9457 §3.2), such as `productIds`. */
export type ProblemExtensions = Readonly<Record<string, unknown>>;

/**
 * What the mapping decides; the filter adds the request-bound members. `extensions` are spread
 * into the document, under the standard members, which always win.
 */
export type ProblemDraft = Omit<ProblemDetails, 'type' | 'title' | 'instance' | 'correlationId'> & {
  extensions?: ProblemExtensions;
};
