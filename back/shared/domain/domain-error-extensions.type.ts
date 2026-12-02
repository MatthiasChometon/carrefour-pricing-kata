import type { ReservedErrorMember } from './reserved-error-member.type.ts';

/**
 * Machine-readable facts a business error carries besides its message, such as the ids that
 * caused it. A reserved name is a compile error; the problem-details filter still drops one at
 * runtime, as a second guard.
 */
export type DomainErrorExtensions = Readonly<Record<string, unknown>> & {
  readonly [K in ReservedErrorMember]?: never;
};
