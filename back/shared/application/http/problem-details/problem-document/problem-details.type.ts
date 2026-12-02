import type { DomainErrorExtensions } from '../../../../domain/domain-error-extensions.type.ts';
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

/** Extension members of one error (RFC 9457 §3.2), such as `productIds`; never a standard name. */
export type ProblemExtensions = DomainErrorExtensions;

/**
 * What the mapping decides; the filter adds the request-bound members. `extensions` are spread
 * into the document without any reserved name, so a standard member can never be overwritten.
 */
export type ProblemDraft = Omit<ProblemDetails, 'type' | 'title' | 'instance' | 'correlationId'> & {
  extensions?: ProblemExtensions;
};
