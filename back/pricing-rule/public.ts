/**
 * The public entry point of the pricing-rule slice: the only file another slice may import from it
 * (enforced by ESLint).
 */
export { PRICING_RULE_KINDS, type PricingRuleKind } from './domain/discount/pricing-rule-kind.ts';
export { PRICING_RULE_STATUSES } from './domain/status/pricing-rule-status.ts';
export { offerInForceAt } from './infrastructure/rule-in-force-at.ts';
/** The ranking of ADR 0013, for application code; a domain imports it from `domain/public.ts`. */
export * from './domain/public.ts';
