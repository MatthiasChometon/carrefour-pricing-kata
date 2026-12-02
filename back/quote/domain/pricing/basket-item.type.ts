import type { QuotableProduct } from '../candidates/quotable-product.type.ts';

/** A known product and how many units of it the basket holds. */
export type BasketItem = { product: QuotableProduct; quantity: number };
