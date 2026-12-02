import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';
import type { PricingRule } from './rule/pricing-rule.type.ts';

export class GetPricingRule {
  constructor(private readonly rules: PricingRuleRepository) {}

  async execute(id: number): Promise<PricingRule> {
    const rule = await this.rules.findById(id);
    if (rule === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    return rule;
  }
}
