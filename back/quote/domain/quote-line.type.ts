import type { AppliedRule } from './line-pricing/applied-rule.type.ts';

/** One priced line: `totalCents = baseTotalCents - discountCents`, never negative. */
export type QuoteLine = {
  productId: number;
  label: string;
  quantity: number;
  unitPriceCents: number;
  baseTotalCents: number;
  discountCents: number;
  totalCents: number;
  /** In the order they were applied. */
  appliedRules: AppliedRule[];
};
