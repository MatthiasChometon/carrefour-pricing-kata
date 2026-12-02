import type { PricingRuleRepository } from '../pricing-rule-repository.ts';
import type { PricingRulePage } from './pricing-rule-page.type.ts';
import {
  PRICING_RULE_QUERY_DEFAULTS,
  type PricingRuleQueryInput,
} from './pricing-rule-query-defaults.ts';

export class ListPricingRules {
  constructor(private readonly rules: PricingRuleRepository) {}

  execute({
    sort,
    order,
    page,
    pageSize,
    ...filters
  }: PricingRuleQueryInput): Promise<PricingRulePage> {
    return this.rules.list({
      ...filters,
      sort: sort ?? PRICING_RULE_QUERY_DEFAULTS.sort,
      order: order ?? PRICING_RULE_QUERY_DEFAULTS.order,
      page: page ?? PRICING_RULE_QUERY_DEFAULTS.page,
      pageSize: pageSize ?? PRICING_RULE_QUERY_DEFAULTS.pageSize,
    });
  }
}
