import type { QuotableProduct } from './quotable-product.type.ts';

/**
 * What one read of the catalogue returns: whether the segment exists, and the products found,
 * each with its candidate rules. A requested id missing from `products` does not exist.
 */
export type CandidateSearch = {
  segmentKnown: boolean;
  products: QuotableProduct[];
};
