/**
 * The domain entry point of the pricing-rule slice: the conflict resolution of a line (ADR 0013),
 * pure domain code that `quote` prices with. The only file of another slice a domain may import
 * (ADR 0028), so it re-exports domain files only, never `infrastructure/` nor a framework.
 */
export { resolveLine } from './ranking/resolve-line.ts';
export type { RankedRule } from './ranking/ranked-rule.type.ts';
export type { AmountTaken, RuleTaking } from './ranking/rule-taking.type.ts';
export { percentageOfCents } from './ranking/percentage-of-cents.ts';
export { freeUnitsOf } from './ranking/free-units.ts';
