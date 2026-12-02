import type { PricingRuleQueryInput } from '../../domain/listing/pricing-rule-query-defaults.ts';
import type { ListPricingRulesQueryDto } from '../dto/list-pricing-rules-query.dto.ts';

/** Only the filters present; ordering and paging left out get the domain defaults. */
export const toListQuery = (dto: ListPricingRulesQueryDto): PricingRuleQueryInput => ({
  ...(dto.status !== undefined && { status: dto.status }),
  ...(dto.kind !== undefined && { kind: dto.kind }),
  ...(dto.productId !== undefined && { productId: dto.productId }),
  ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
  ...(dto.segmentCode !== undefined && { segmentCode: dto.segmentCode }),
  ...(dto.activeAt !== undefined && { activeAt: new Date(dto.activeAt) }),
  ...(dto.sort !== undefined && { sort: dto.sort }),
  ...(dto.order !== undefined && { order: dto.order }),
  ...(dto.page !== undefined && { page: dto.page }),
  ...(dto.pageSize !== undefined && { pageSize: dto.pageSize }),
});
