import type { PricingRuleQuery } from '../domain/listing/pricing-rule-query.type.ts';
import type { ListPricingRulesQueryDto } from './dto/list-pricing-rules-query.dto.ts';
import { DEFAULT_PAGE_SIZE } from './dto/pagination.constants.ts';

const DEFAULT_SORT = 'priority';
const DEFAULT_ORDER = 'desc';

export const toListQuery = (dto: ListPricingRulesQueryDto): PricingRuleQuery => ({
  ...(dto.status !== undefined && { status: dto.status }),
  ...(dto.kind !== undefined && { kind: dto.kind }),
  ...(dto.productId !== undefined && { productId: dto.productId }),
  ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
  ...(dto.segmentCode !== undefined && { segmentCode: dto.segmentCode }),
  ...(dto.activeAt !== undefined && { activeAt: new Date(dto.activeAt) }),
  sort: dto.sort ?? DEFAULT_SORT,
  order: dto.order ?? DEFAULT_ORDER,
  page: dto.page ?? 1,
  pageSize: dto.pageSize ?? DEFAULT_PAGE_SIZE,
});
