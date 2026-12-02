import type { ProductSearch } from '../domain/product-search.type.ts';
import { DEFAULT_PRODUCT_LIMIT } from './dto/catalog-limits.constants.ts';
import type { ProductSearchQueryDto } from './dto/product-search-query.dto.ts';

export const toProductSearch = (dto: ProductSearchQueryDto): ProductSearch => ({
  ...(dto.search !== undefined && { text: dto.search }),
  ...(dto.ids !== undefined && { ids: dto.ids }),
  limit: dto.limit ?? DEFAULT_PRODUCT_LIMIT,
});
