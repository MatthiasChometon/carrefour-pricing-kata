import * as Sentry from '@sentry/nestjs';
import type { ErrorReportContext } from '../../../application/ports/error-reporting/error-report-context.type.ts';
import { ErrorReporter } from '../../../application/ports/error-reporting/error-reporter.ts';

/** The slice of the Sentry SDK the reporter needs, swapped for a spy in tests. */
export type CaptureException = (
  error: unknown,
  context: { readonly tags: Record<string, string> },
) => string;

/** Sends unexpected errors to Sentry, tagged with the request id (the problem's correlationId). */
export class SentryErrorReporter extends ErrorReporter {
  constructor(private readonly captureException: CaptureException = Sentry.captureException) {
    super();
  }

  report(error: unknown, { requestId, method, path }: ErrorReportContext): void {
    this.captureException(error, {
      tags: { request_id: requestId, 'http.method': method, 'http.route_path': path },
    });
  }
}
