import type { PricingRulePage } from '../../domain/listing/pricing-rule-page.type.ts';
import type { PricingRule } from '../../domain/rule/pricing-rule.ts';
import type { PricingRulePageResponse, PricingRuleResponse } from './pricing-rule-response.type.ts';

/** The aggregate as the API shows it, from its snapshot; when it went active stays internal. */
export const toPricingRuleResponse = (rule: PricingRule): PricingRuleResponse => {
  const snapshot = rule.toSnapshot();
  return {
    id: snapshot.id,
    name: snapshot.name,
    description: snapshot.description ?? null,
    ...snapshot.discount,
    productId: snapshot.target.type === 'product' ? snapshot.target.productId : null,
    categoryId: snapshot.target.type === 'category' ? snapshot.target.categoryId : null,
    segmentCode: snapshot.segmentCode ?? null,
    validFrom: snapshot.validFrom.toISOString(),
    validUntil: snapshot.validUntil?.toISOString() ?? null,
    priority: snapshot.priority,
    stackable: snapshot.stackable,
    status: snapshot.status,
    version: snapshot.version,
    timeWindows: [...snapshot.windows],
    createdAt: snapshot.createdAt.toISOString(),
    updatedAt: snapshot.updatedAt.toISOString(),
  };
};

export const toPricingRulePageResponse = (page: PricingRulePage): PricingRulePageResponse => ({
  ...page,
  items: page.items.map(toPricingRuleResponse),
});
