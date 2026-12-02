/** Whether the API can serve requests: today it only depends on the database. */
export type Readiness = 'ready' | 'database_unreachable';
