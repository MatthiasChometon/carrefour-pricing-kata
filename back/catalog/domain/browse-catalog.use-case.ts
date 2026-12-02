import type { CatalogCategory } from './catalog-category.type.ts';
import type { CatalogProduct } from './catalog-product.type.ts';
import type { CatalogReader } from './catalog-reader.ts';
import type { CustomerSegment } from './customer-segment.type.ts';
import type { ProductSearch } from './product-search.type.ts';

/**
 * What the back-office pickers need to build a rule or a basket: products found by label or EAN,
 * the categories and the customer segments. Read-only; a blank search text means no text filter.
 */
export class BrowseCatalog {
  constructor(private readonly reader: CatalogReader) {}

  searchProducts({ text, ids, limit }: ProductSearch): Promise<CatalogProduct[]> {
    const trimmed = text?.trim();
    return this.reader.searchProducts({
      ...(trimmed === undefined || trimmed === '' ? {} : { text: trimmed }),
      ...(ids === undefined ? {} : { ids }),
      limit,
    });
  }

  categories(): Promise<CatalogCategory[]> {
    return this.reader.categories();
  }

  customerSegments(): Promise<CustomerSegment[]> {
    return this.reader.customerSegments();
  }
}
