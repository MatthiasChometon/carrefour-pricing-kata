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

/** What the mapping decides; the filter adds the request-bound members. */
export type ProblemDraft = Omit<ProblemDetails, 'type' | 'title' | 'instance' | 'correlationId'>;
