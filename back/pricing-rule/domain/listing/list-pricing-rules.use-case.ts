import type { PricingRulePage } from './pricing-rule-page.type.ts';
import type { PricingRuleQuery } from './pricing-rule-query.type.ts';
import type { PricingRuleRepository } from '../pricing-rule-repository.ts';

export class ListPricingRules {
  constructor(private readonly rules: PricingRuleRepository) {}

  execute(query: PricingRuleQuery): Promise<PricingRulePage> {
    return this.rules.list(query);
  }
}
