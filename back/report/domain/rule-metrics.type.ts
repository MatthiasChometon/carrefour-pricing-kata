/**
 * What a rule did over a period (see migration 0009 for the exact definitions). Money in integer
 * cents; `usageRate` is a ratio rounded to 4 decimals (0.2911 = 29.11 %), null when no receipt
 * was eligible.
 */
export type RuleMetrics = {
  lines: number;
  units: number;
  revenueCents: number;
  discountCents: number;
  sales: number;
  /** Null when the rule was used by no receipt. */
  averageBasketCents: number | null;
  eligibleSales: number;
  usageRate: number | null;
};
