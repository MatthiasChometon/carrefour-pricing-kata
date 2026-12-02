/**
 * Machine-readable facts a business error carries besides its message, such as the ids that
 * caused it. The HTTP layer renders them as RFC 9457 extension members.
 */
export type DomainErrorExtensions = Readonly<Record<string, unknown>>;
