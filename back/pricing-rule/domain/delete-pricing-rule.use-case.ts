import type { Clock } from '../../shared/domain/clock.type.ts';
import type { DomainEventPublisher } from '../../shared/domain/events/domain-event-publisher.ts';
import { PricingRuleNotDeletableError } from './pricing-rule-not-deletable.error.ts';
import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';
import type { PricingRule } from './rule/pricing-rule.ts';

/**
 * Only an unused draft is deleted; anything else must be archived (ADR 0012).
 *
 * The client sends no version, so a delete never fails as stale. When the guarded delete removes
 * nothing, the rule is read again and the aggregate decides again: gone answers not found, no
 * longer a draft answers not deletable. A draft still at the version first read was refused
 * because a sale line refers to it (not deletable); a draft changed in between is deleted again
 * once, at its new version.
 */
export class DeletePricingRule {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly events: DomainEventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(id: number, actor: string): Promise<void> {
    const first = await this.readDeletable(id);
    if (await this.deleted(first, actor)) {
      return;
    }
    const latest = await this.readDeletable(id);
    if (latest.version !== first.version && (await this.deleted(latest, actor))) {
      return;
    }
    await this.readDeletable(id);
    throw new PricingRuleNotDeletableError(id);
  }

  /** Throws when the rule is gone or the aggregate refuses to delete it as it is now. */
  private async readDeletable(id: number): Promise<PricingRule> {
    const rule = await this.rules.findById(id);
    if (rule === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    rule.delete(this.clock());
    return rule;
  }

  private async deleted(rule: PricingRule, actor: string): Promise<boolean> {
    if (!(await this.rules.delete(rule, actor))) {
      return false;
    }
    await this.events.publish(rule.pullEvents());
    return true;
  }
}
