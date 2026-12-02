import type { QuoteDiscountKind } from '../discount/quote-discount-kind.ts';
import type { Money } from '../money/money.ts';

/** A rule that took something off a line, and how much. */
export type AppliedRule = {
  id: number;
  name: string;
  kind: QuoteDiscountKind;
  discount: Money;
};
