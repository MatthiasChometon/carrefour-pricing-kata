import { ErrorReporter } from '../../application/ports/error-reporting/error-reporter.ts';

/** SENTRY_DSN unset (local runs, tests): unexpected errors are only logged. */
export class NoopErrorReporter extends ErrorReporter {
  report(): void {
    // Nothing to send: the ProblemDetailsFilter has already logged the error.
  }
}
