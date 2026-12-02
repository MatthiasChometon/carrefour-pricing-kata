import { Global, Module } from '@nestjs/common';
import { SentryModule } from '@sentry/nestjs/setup';
import { ErrorReporter } from '../../application/ports/error-reporting/error-reporter.ts';
import { AppConfig } from '../config/app-config.ts';
import { NoopErrorReporter } from './noop-error-reporter.ts';
import { SentryErrorReporter } from './sentry/sentry-error-reporter.ts';

/**
 * Provides the ErrorReporter used by the ProblemDetailsFilter. SentryModule only names the traced
 * transactions after the route; it does nothing while Sentry is not initialised (no DSN).
 */
@Global()
@Module({
  imports: [SentryModule.forRoot()],
  providers: [
    {
      provide: ErrorReporter,
      useFactory: (config: AppConfig): ErrorReporter =>
        config.values.sentry.enabled ? new SentryErrorReporter() : new NoopErrorReporter(),
      inject: [AppConfig],
    },
  ],
  exports: [ErrorReporter],
})
export class ErrorReportingModule {}
