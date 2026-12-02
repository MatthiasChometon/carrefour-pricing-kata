import type { Clock } from '../../../shared/domain/clock.type.ts';
import type { DomainEventPublisher } from '../../../shared/domain/events/domain-event-publisher.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';
import { PricingRuleNotFoundError } from '../pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from '../pricing-rule-repository.ts';
import type { PricingRule } from '../rule/pricing-rule.ts';
import type { TargetStatus } from './pricing-rule-lifecycle.ts';

/**
 * Activates or archives a rule, with the same optimistic concurrency as a patch: the aggregate
 * checks the transition against the rule as read, the repository writes it only if its version
 * did not change in between.
 */
export class ChangePricingRuleStatus {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly events: DomainEventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(
    id: number,
    to: TargetStatus,
    expectedVersion: number,
    actor: string,
  ): Promise<PricingRule> {
    const rule = await this.rules.findById(id);
    if (rule === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    if (to === 'active') {
      rule.activate(expectedVersion, this.clock());
    } else {
      rule.archive(expectedVersion, this.clock());
    }
    const saved =
      (await this.rules.save(rule, actor)) ??
      (await this.failureOfConcurrentChange(id, expectedVersion));
    await this.events.publish(rule.pullEvents());
    return saved;
  }

  /** The rule changed between the read and the write (any change bumps its version). */
  private async failureOfConcurrentChange(id: number, expectedVersion: number): Promise<never> {
    if ((await this.rules.findById(id)) === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    throw new StaleVersionError(id, expectedVersion);
  }
}
