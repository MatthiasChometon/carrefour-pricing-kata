import type { DomainErrorExtensions } from '../../../shared/domain/domain-error-extensions.type.ts';
import { DomainError } from '../../../shared/domain/domain-error.ts';
import type { CalendarDay } from '../calendar/calendar-day.ts';

/** The daily view does not hold the whole of a day asked for yet: a refresh comes first. */
export class ExportPeriodNotClosedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'export_period_not_closed';

  constructor(readonly closedUntil: CalendarDay) {
    super(
      `Only the days before ${closedUntil} are complete in the daily statistics: ` +
        'refresh them (POST /reports/refresh) or export earlier days.',
    );
  }

  override get extensions(): DomainErrorExtensions {
    return { closedUntil: this.closedUntil };
  }
}
