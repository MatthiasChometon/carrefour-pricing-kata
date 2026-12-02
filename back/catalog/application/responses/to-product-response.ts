import type { CatalogProduct } from '../../domain/catalog-product.type.ts';
import type { ProductResponse } from './catalog-response.type.ts';

export const toProductResponse = (product: CatalogProduct): ProductResponse => ({
  id: product.id,
  ean: product.ean,
  label: product.label,
  categoryId: product.categoryId,
  basePriceCents: product.basePriceCents,
});
