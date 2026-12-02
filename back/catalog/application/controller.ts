import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/public.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { BrowseCatalog } from '../domain/browse-catalog.use-case.ts';
import {
  MAX_PRODUCT_IDS,
  MAX_PRODUCT_LIMIT,
  MAX_SEARCH_LENGTH,
} from './dto/catalog-limits.constants.ts';
import { ProductSearchQueryDto } from './dto/product-search-query.dto.ts';
import type {
  CategoryResponse,
  CustomerSegmentResponse,
  ProductResponse,
} from './responses/catalog-response.type.ts';
import { CategoryResponseDto } from './responses/category-response.dto.ts';
import { CustomerSegmentResponseDto } from './responses/customer-segment-response.dto.ts';
import { ProductResponseDto } from './responses/product-response.dto.ts';
import { toCategoryResponse } from './responses/to-category-response.ts';
import { toCustomerSegmentResponse } from './responses/to-customer-segment-response.ts';
import { toProductResponse } from './responses/to-product-response.ts';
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
      `A search over ${String(MAX_SEARCH_LENGTH)} characters, an id that is not a positive ` +
      `integer, more than ${String(MAX_PRODUCT_IDS)} ids or a limit out of 1..${String(MAX_PRODUCT_LIMIT)}.`,
    429: 'Too many requests.',
  })
  async products(@Query() query: ProductSearchQueryDto): Promise<ProductResponse[]> {
    const products = await this.catalog.searchProducts(toProductSearch(query));
    return products.map(toProductResponse);
  }

  @Get('categories')
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({ description: 'Every category, ordered by label.', type: [CategoryResponseDto] })
  @ApiProblemResponses({ 429: 'Too many requests.' })
  async categories(): Promise<CategoryResponse[]> {
    return (await this.catalog.categories()).map(toCategoryResponse);
  }

  @Get('customer-segments')
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({
    description: 'Every customer segment, ordered by code.',
    type: [CustomerSegmentResponseDto],
  })
  @ApiProblemResponses({ 429: 'Too many requests.' })
  async customerSegments(): Promise<CustomerSegmentResponse[]> {
    return (await this.catalog.customerSegments()).map(toCustomerSegmentResponse);
  }
}
