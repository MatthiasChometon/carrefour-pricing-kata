import type { CatalogCategory } from '../domain/catalog-category.type.ts';
import type { CatalogProduct } from '../domain/catalog-product.type.ts';
import { CatalogReader } from '../domain/catalog-reader.ts';
import type { CustomerSegment } from '../domain/customer-segment.type.ts';
import type { ProductSearch } from '../domain/product-search.type.ts';

/** Serves what it was given and records the searches; the SQL matching is covered by the adapter. */
export class InMemoryCatalogReader extends CatalogReader {
  readonly searches: ProductSearch[] = [];

  constructor(
    private readonly products: CatalogProduct[] = [],
    private readonly categoryList: CatalogCategory[] = [],
    private readonly segmentList: CustomerSegment[] = [],
  ) {
    super();
  }

  searchProducts(search: ProductSearch): Promise<CatalogProduct[]> {
    this.searches.push(search);
    return Promise.resolve(this.products.slice(0, search.limit));
  }

  categories(): Promise<CatalogCategory[]> {
    return Promise.resolve(this.categoryList);
  }

  customerSegments(): Promise<CustomerSegment[]> {
    return Promise.resolve(this.segmentList);
  }
}
