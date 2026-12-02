import type { CatalogProduct } from '../../domain/catalog-product.type.ts';
import type { ProductRow } from './product-row.type.ts';

export const toCatalogProduct = (row: ProductRow): CatalogProduct => ({
  id: Number(row.id),
  ean: row.ean,
  label: row.label,
  categoryId: row.category_id,
  basePriceCents: row.base_price_cents,
});
