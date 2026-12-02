import type { Pool } from 'pg';
import type { CatalogCategory } from '../domain/catalog-category.type.ts';
import type { CatalogProduct } from '../domain/catalog-product.type.ts';
import { CatalogReader } from '../domain/catalog-reader.ts';
import type { CustomerSegment } from '../domain/customer-segment.type.ts';
import type { ProductSearch } from '../domain/product-search.type.ts';
import type { CategoryRow } from './rows/category-row.type.ts';
import type { CustomerSegmentRow } from './rows/customer-segment-row.type.ts';
import type { ProductRow } from './rows/product-row.type.ts';
import { toCatalogCategory } from './rows/to-catalog-category.ts';
import { toCatalogProduct } from './rows/to-catalog-product.ts';
import { toCustomerSegment } from './rows/to-customer-segment.ts';
import { toProductSearchFilters } from './product-search-filters.ts';

/**
 * Reads the reference data. The product search scans a table of a few thousand rows, cheaper
 * than maintaining a trigram index at this size.
 */
export class PgCatalogReader extends CatalogReader {
  constructor(private readonly pool: Pool) {
    super();
  }

  async searchProducts(search: ProductSearch): Promise<CatalogProduct[]> {
    const { where, values } = toProductSearchFilters(search);
    const { rows } = await this.pool.query<ProductRow>(
      `select p.id, p.ean, p.label, p.category_id, p.base_price_cents
       from product p
       ${where}
       order by p.label, p.id
       limit $${String(values.length + 1)}`,
      [...values, search.limit],
    );
    return rows.map(toCatalogProduct);
  }

  async categories(): Promise<CatalogCategory[]> {
    const { rows } = await this.pool.query<CategoryRow>(
      'select id, code, label from category order by label, id',
    );
    return rows.map(toCatalogCategory);
  }

  async customerSegments(): Promise<CustomerSegment[]> {
    const { rows } = await this.pool.query<CustomerSegmentRow>(
      'select code, label from customer_segment order by code',
    );
    return rows.map(toCustomerSegment);
  }
}
