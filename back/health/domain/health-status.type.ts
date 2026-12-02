/** The only status a health route answers with; a failure is an HTTP error, not a status. */
export const HEALTHY = 'ok';

export type HealthStatus = { status: typeof HEALTHY };
