import type { Clock } from '../../shared/domain/clock.type.ts';
import type { DomainEventPublisher } from '../../shared/domain/events/domain-event-publisher.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';
import type { NewPricingRuleInput } from './rule/definition/pricing-rule-definition-input.type.ts';
import { PricingRule } from './rule/pricing-rule.ts';

/** Every rule starts as a draft: it applies to nothing until it is activated. */
export class CreatePricingRule {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly events: DomainEventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(input: NewPricingRuleInput, actor: string): Promise<PricingRule> {
    const rule = PricingRule.create(await this.rules.nextId(), input, this.clock());
    const stored = await this.rules.add(rule, actor);
    await this.events.publish(rule.pullEvents());
    return stored;
  }
}
