/**
 * Machine-readable facts a business error carries besides its message, such as the ids that
 * caused it. The domain knows nothing of HTTP: the problem-details filter renders them as RFC 9457
 * extension members and drops any name a standard member owns.
 */
export type DomainErrorExtensions = Readonly<Record<string, unknown>>;
