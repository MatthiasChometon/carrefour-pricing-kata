import type { DomainEvent } from './domain-event.type.ts';

/**
 * Port through which a use case hands over the events of a committed change. Called after the
 * commit only, so a subscriber never hears of a change that was rolled back.
 */
export abstract class DomainEventPublisher {
  abstract publish(events: readonly DomainEvent[]): Promise<void>;
}
