import type { CatalogCategory } from './catalog-category.type.ts';
import type { CatalogProduct } from './catalog-product.type.ts';
import type { CustomerSegment } from './customer-segment.type.ts';
import type { ProductSearch } from './product-search.type.ts';

/** Read side of the reference data; an abstract class so that it doubles as the Nest DI token. */
export abstract class CatalogReader {
  abstract searchProducts(search: ProductSearch): Promise<CatalogProduct[]>;

  /** Every category, ordered by label. */
  abstract categories(): Promise<CatalogCategory[]>;

  /** Every customer segment, ordered by code. */
  abstract customerSegments(): Promise<CustomerSegment[]>;
}
