import type { PricingRuleDefinitionInput } from './rule/pricing-rule-definition.type.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';
import { definePricingRule } from './rule/pricing-rule.ts';
import type { PricingRule } from './rule/pricing-rule.type.ts';

/** Every rule starts as a draft: it applies to nothing until it is activated. */
export class CreatePricingRule {
  constructor(private readonly rules: PricingRuleRepository) {}

  async execute(input: PricingRuleDefinitionInput, actor: string): Promise<PricingRule> {
    const definition = definePricingRule(input);
    return await this.rules.create(definition, actor);
  }
}
