'use server';

import type { Product } from './catalog.type';
import { searchProducts } from './catalog-data';

const MAX_SEARCH_LENGTH = 100;

export type ProductSearch = { ok: true; products: Product[] } | { ok: false };

/** The product picker's search, run on the server so the browser never calls the API. */
export const searchProductsAction = async (search: string): Promise<ProductSearch> => {
  const term = search.trim().slice(0, MAX_SEARCH_LENGTH);
  if (term === '') {
    return { ok: true, products: [] };
  }
  const result = await searchProducts(term);
  return result.ok ? { ok: true, products: result.data } : { ok: false };
};
