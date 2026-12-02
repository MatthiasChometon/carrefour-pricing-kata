import type { QuoteDiscount } from '../line-pricing/quote-discount.type.ts';

/** A rule in force for a product, its segment and the instant of the quote (selected in SQL). */
export type CandidateRule = {
  id: number;
  name: string;
  priority: number;
  stackable: boolean;
  discount: QuoteDiscount;
};
