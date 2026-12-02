import { DomainError } from '../../../shared/domain/domain-error.ts';

export class InvalidReportPeriodError extends DomainError {
  readonly kind = 'invalid';
  readonly code = 'invalid_report_period';
}
