import type { components } from '@/shared/api/schema';

/** The lifecycle statuses, as the API's OpenAPI document enumerates them. */
export type PricingRuleStatus = components['schemas']['PercentageRuleResponseDto']['status'];

// Each status exactly once: a status the API adds or drops fails the typecheck here.
const STATUSES = {
  draft: 'draft',
  active: 'active',
  archived: 'archived',
} as const satisfies { [Status in PricingRuleStatus]: Status };

/** The statuses in lifecycle order, for filters and URL validation. */
export const PRICING_RULE_STATUSES: readonly PricingRuleStatus[] = Object.values(STATUSES);
