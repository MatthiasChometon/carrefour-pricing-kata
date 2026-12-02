import type { PricingRulePage } from '../domain/listing/pricing-rule-page.type.ts';
import type { PricingRule } from '../domain/rule/pricing-rule.type.ts';
import type { PricingRulePageResponse, PricingRuleResponse } from './pricing-rule-response.type.ts';

export const toPricingRuleResponse = (rule: PricingRule): PricingRuleResponse => ({
  id: rule.id,
  name: rule.name,
  description: rule.description ?? null,
  ...rule.discount,
  productId: rule.target.type === 'product' ? rule.target.productId : null,
  categoryId: rule.target.type === 'category' ? rule.target.categoryId : null,
  segmentCode: rule.segmentCode ?? null,
  validFrom: rule.validFrom.toISOString(),
  validUntil: rule.validUntil?.toISOString() ?? null,
  priority: rule.priority,
  stackable: rule.stackable,
  status: rule.status,
  version: rule.version,
  timeWindows: [...rule.windows],
  createdAt: rule.createdAt.toISOString(),
  updatedAt: rule.updatedAt.toISOString(),
});

export const toPricingRulePageResponse = (page: PricingRulePage): PricingRulePageResponse => ({
  ...page,
  items: page.items.map(toPricingRuleResponse),
});
