import { STATUS_INTERNAL_SERVER_ERROR } from '../problem-details/to-problem/status-codes.constants.ts';
import { isExpectedError } from '../../ports/error-reporting/is-expected-error.ts';

/** Only unexpected errors are reported: a 5xx that no domain rule or HTTP exception explains. */
export const shouldReport = (error: unknown, status: number): boolean =>
  status >= STATUS_INTERNAL_SERVER_ERROR && !isExpectedError(error);
