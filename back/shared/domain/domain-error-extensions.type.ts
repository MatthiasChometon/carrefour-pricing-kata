import type { ReservedProblemMember } from './reserved-problem-member.type.ts';

/**
 * Machine-readable facts a business error carries besides its message, such as the ids that
 * caused it. The HTTP layer renders them as RFC 9457 extension members, so the names of the
 * standard members are forbidden at compile time.
 */
export type DomainErrorExtensions = Readonly<
  Record<string, unknown> & { [member in ReservedProblemMember]?: never }
>;
