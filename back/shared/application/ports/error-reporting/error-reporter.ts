import type { ErrorReportContext } from './error-report-context.type.ts';

/** Port: sends an unexpected error to the error tracker (Sentry, or nothing). Never throws. */
export abstract class ErrorReporter {
  abstract report(error: unknown, context: ErrorReportContext): void;
}
