import type { ErrorReportContext } from '../http/error-reporting/error-report-context.type.ts';
import { ErrorReporter } from '../http/error-reporting/error-reporter.ts';

/** Spy on the error-reporting port: keeps what would have gone to Sentry, sends nothing. */
export class RecordingErrorReporter extends ErrorReporter {
  readonly reports: { error: unknown; context: ErrorReportContext }[] = [];

  report(error: unknown, context: ErrorReportContext): void {
    this.reports.push({ error, context });
  }
}
