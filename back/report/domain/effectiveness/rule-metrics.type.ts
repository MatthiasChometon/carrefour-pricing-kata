/**
 * What a rule did over a period (see migration 0009 for the exact definitions, 0016 for the
 * attributed revenue). Money in integer cents; `usageRate` is a ratio rounded to 4 decimals
 * (0.2911 = 29.11 %), null when no receipt was eligible.
 */
export type RuleMetrics = {
  lines: number;
  units: number;
  /** Every discounted line counts whole, for each rule applied to it. */
  revenueCents: number;
  /** Each discounted line split between its rules, pro rata of their discounts: adds up. */
  attributedRevenueCents: number;
  discountCents: number;
  sales: number;
  /** Null when the rule was used by no receipt. */
  averageBasketCents: number | null;
  eligibleSales: number;
  usageRate: number | null;
};
