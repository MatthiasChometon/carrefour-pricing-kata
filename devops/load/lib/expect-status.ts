import { check } from 'k6';

import type { Response } from './api-client.ts';

/** Checks the status code; a failed check counts against the `checks` threshold. */
export const expectStatus = (response: Response, status: number, what: string): boolean =>
  check(response, { [`${what} answers ${status}`]: (r) => r.status === status });
