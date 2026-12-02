import type { Clock } from '../../../shared/domain/clock.type.ts';
import type { DomainEventPublisher } from '../../../shared/domain/events/domain-event-publisher.ts';
import { PricingRuleNotFoundError } from '../pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from '../pricing-rule-repository.ts';
import type { PricingRule } from '../rule/pricing-rule.ts';
import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import type { PricingRulePatch } from './pricing-rule-patch.type.ts';
import { StaleVersionError } from './stale-version.error.ts';

/**
 * Optimistic concurrency: the aggregate checks the patch against the rule as read, then the
 * repository writes it only if nobody changed it in between (version guard inside the UPDATE).
 * A patch that changes nothing writes nothing: no new version, no event, the rule as read.
 */
export class UpdatePricingRule {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly events: DomainEventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(id: number, patch: PricingRulePatch, actor: string): Promise<PricingRule> {
    const rule = await this.rules.findById(id);
    if (rule === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    if (rule.patch(patch, this.clock()).length === 0) {
      return rule;
    }
    const saved =
      (await this.rules.save(rule, actor)) ??
      (await this.failureOfConcurrentUpdate(id, patch.version));
    await this.events.publish(rule.pullEvents());
    return saved;
  }

  /** The rule changed between the read and the write: says how, from its latest state. */
  private async failureOfConcurrentUpdate(id: number, expectedVersion: number): Promise<never> {
    const latest = await this.rules.findById(id);
    if (latest === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    if (latest.status === 'archived') {
      throw new ArchivedRuleImmutableError(id);
    }
    throw new StaleVersionError(id, expectedVersion);
  }
}
