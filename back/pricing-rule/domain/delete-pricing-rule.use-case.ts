import type { Clock } from '../../shared/domain/clock.type.ts';
import type { DomainEventPublisher } from '../../shared/domain/events/domain-event-publisher.ts';
import { StaleVersionError } from './editing/stale-version.error.ts';
import { PricingRuleNotDeletableError } from './pricing-rule-not-deletable.error.ts';
import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';

/** Only an unused draft is deleted; anything else must be archived (ADR 0012). */
export class DeletePricingRule {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly events: DomainEventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(id: number, actor: string): Promise<void> {
    const rule = await this.rules.findById(id);
    if (rule === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    rule.delete(this.clock());
    if (!(await this.rules.delete(rule, actor))) {
      await this.failureOfDelete(id, rule.version);
    }
    await this.events.publish(rule.pullEvents());
  }

  /** The store refused: the rule went or changed in between, or a sale refers to the draft. */
  private async failureOfDelete(id: number, readVersion: number): Promise<never> {
    const latest = await this.rules.findById(id);
    if (latest === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    if (latest.version !== readVersion) {
      throw new StaleVersionError(id, readVersion);
    }
    throw new PricingRuleNotDeletableError(id);
  }
}
