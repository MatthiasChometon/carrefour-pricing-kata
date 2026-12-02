import { Logger } from '@nestjs/common';
import { DomainEventPublisher } from '../../domain/events/domain-event-publisher.ts';
import type { DomainEvent } from '../../domain/events/domain-event.type.ts';

/**
 * In-process adapter: its only subscriber is the business log, one structured (pino) line per
 * event. There is no broker on purpose (ADR 0022): the audit trigger stays the audit trail, and
 * nothing outside this process needs to react to a rule change yet.
 */
export class LoggingDomainEventPublisher extends DomainEventPublisher {
  private readonly logger = new Logger('DomainEvents');

  publish(events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      this.logger.log({ msg: event.type, domainEvent: event });
    }
    return Promise.resolve();
  }
}
