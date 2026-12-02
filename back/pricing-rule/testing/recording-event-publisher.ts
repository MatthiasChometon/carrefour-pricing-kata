import type { DomainEvent } from '../../shared/domain/events/domain-event.type.ts';
import { DomainEventPublisher } from '../../shared/domain/events/domain-event-publisher.ts';

/** Keeps what the use cases publish, in order, to check which events left and when. */
export class RecordingEventPublisher extends DomainEventPublisher {
  readonly published: DomainEvent[] = [];

  publish(events: readonly DomainEvent[]): Promise<void> {
    this.published.push(...events);
    return Promise.resolve();
  }

  /** The types published so far, the shortest way to assert on them. */
  get types(): string[] {
    return this.published.map((event) => event.type);
  }
}
