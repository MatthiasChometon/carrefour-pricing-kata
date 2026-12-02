import type { QuoteDiscountKind } from './quote-discount.type.ts';

/** A rule that took something off a line, and how much. */
export type AppliedRule = {
  id: number;
  name: string;
  kind: QuoteDiscountKind;
  discountCents: number;
};
