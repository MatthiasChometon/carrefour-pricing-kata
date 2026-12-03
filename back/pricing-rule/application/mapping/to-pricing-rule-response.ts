import type { PricingRulePage } from '../../domain/listing/pricing-rule-page.type.ts';
import type { PricingRule } from '../../domain/rule/pricing-rule.ts';
import type { RuleShadowing } from '../../domain/shadowing/rule-shadowing.type.ts';
import type {
  PricingRuleDetailResponse,
  PricingRulePageResponse,
  PricingRuleResponse,
} from './pricing-rule-response.type.ts';

/** Only a stored rule reaches the API: the store has stamped its instants. */
const stamped = (instant: Date | undefined, field: string): string => {
  if (instant === undefined) {
    throw new Error(`A pricing rule without ${field} reached the API: it was never stored.`);
  }
  return instant.toISOString();
};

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
    createdAt: stamped(snapshot.createdAt, 'createdAt'),
    updatedAt: stamped(snapshot.updatedAt, 'updatedAt'),
  };
};

export const toPricingRuleDetailResponse = (
  rule: PricingRule,
  shadowing: RuleShadowing,
): PricingRuleDetailResponse => ({ ...toPricingRuleResponse(rule), shadowing });

export const toPricingRulePageResponse = (page: PricingRulePage): PricingRulePageResponse => ({
  ...page,
  items: page.items.map(toPricingRuleResponse),
});
