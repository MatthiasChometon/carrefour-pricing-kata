import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../shared/application/auth/roles.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { BrowseCatalog } from '../domain/browse-catalog.use-case.ts';
import type { CatalogCategory } from '../domain/catalog-category.type.ts';
import type { CatalogProduct } from '../domain/catalog-product.type.ts';
import type { CustomerSegment } from '../domain/customer-segment.type.ts';
import { CategoryResponseDto } from './dto/category-response.dto.ts';
import { CustomerSegmentResponseDto } from './dto/customer-segment-response.dto.ts';
import { ProductResponseDto } from './dto/product-response.dto.ts';
import { ProductSearchQueryDto } from './dto/product-search-query.dto.ts';
import { toProductSearch } from './to-product-search.ts';

/**
 * Reference data for the back-office pickers (rule target, basket simulator, segment filters).
 * Read-only, for both roles; the catalogue itself is managed elsewhere.
 */
@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: BrowseCatalog) {}

  @Get('products')
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({
    description: 'At most `limit` products, ordered by label then id.',
    type: [ProductResponseDto],
  })
  @ApiProblemResponses({
    400:
      'A search over 100 characters, an id that is not a positive integer, more than 100 ids ' +
      'or a limit out of 1..100.',
    429: 'Too many requests.',
  })
  products(@Query() query: ProductSearchQueryDto): Promise<CatalogProduct[]> {
    return this.catalog.searchProducts(toProductSearch(query));
  }

  @Get('categories')
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({ description: 'Every category, ordered by label.', type: [CategoryResponseDto] })
  @ApiProblemResponses({ 429: 'Too many requests.' })
  categories(): Promise<CatalogCategory[]> {
    return this.catalog.categories();
  }

  @Get('customer-segments')
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({
    description: 'Every customer segment, ordered by code.',
    type: [CustomerSegmentResponseDto],
  })
  @ApiProblemResponses({ 429: 'Too many requests.' })
  customerSegments(): Promise<CustomerSegment[]> {
    return this.catalog.customerSegments();
  }
}
