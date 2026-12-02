import type { components } from '@/shared/api/schema';

/** The discount kinds, as the API's OpenAPI document enumerates them. */
export type PricingRuleKind = components['schemas']['AppliedRuleResponseDto']['kind'];

// Each kind exactly once: a kind the API adds or drops fails the typecheck here.
const KINDS = {
  percentage: 'percentage',
  fixed_amount: 'fixed_amount',
  buy_x_get_y: 'buy_x_get_y',
} as const satisfies { [Kind in PricingRuleKind]: Kind };

/** The kinds in display order, for selects, filters and URL validation. */
export const PRICING_RULE_KINDS: readonly PricingRuleKind[] = Object.values(KINDS);

/** Whether a posted or URL value is one of the kinds. */
export const isPricingRuleKind = (value: string): value is PricingRuleKind =>
  (PRICING_RULE_KINDS as readonly string[]).includes(value);
