/**
 * The public entry point of the pricing-rule slice: the only file another slice may import from it
 * (enforced by ESLint).
 */
export { PRICING_RULE_KINDS, type PricingRuleKind } from './domain/discount/pricing-rule-kind.ts';
export { PRICING_RULE_STATUSES } from './domain/status/pricing-rule-status.ts';
export { offerInForceAt } from './infrastructure/rule-in-force-at.ts';
/** The conflict resolution of a line (ADR 0013), pure domain code: `quote` prices with it. */
export { resolveLine } from './domain/ranking/resolve-line.ts';
export type { RankedRule } from './domain/ranking/ranked-rule.type.ts';
export type { AmountTaken, RuleTaking } from './domain/ranking/rule-taking.type.ts';
export { percentageOfCents } from './domain/ranking/percentage-of-cents.ts';
export { freeUnitsOf } from './domain/ranking/free-units.ts';
