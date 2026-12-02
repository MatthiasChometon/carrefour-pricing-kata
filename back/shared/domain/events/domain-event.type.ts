/**
 * Something that happened in the domain, named in the past tense (`PricingRuleActivated`). An
 * aggregate records it while it changes; the use case publishes it once the change is committed.
 */
export type DomainEvent = {
  readonly type: string;
  readonly occurredAt: Date;
};
