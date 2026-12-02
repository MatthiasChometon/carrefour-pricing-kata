import type { PricingRulePatch } from '../../domain/editing/pricing-rule-patch.type.ts';
import type { UpdatePricingRuleDto } from '../dto/update/update-pricing-rule.dto.ts';
import { toDiscount } from './to-discount.ts';

/** Only the fields present in the request end up in the patch; `null` becomes a clearing `undefined`. */
export const toPatch = (dto: UpdatePricingRuleDto): PricingRulePatch => ({
  version: dto.version,
  ...(dto.name !== undefined && { name: dto.name }),
  ...(dto.description !== undefined && { description: dto.description ?? undefined }),
  ...('kind' in dto && { discount: toDiscount(dto) }),
  ...((dto.productId !== undefined || dto.categoryId !== undefined) && {
    target: { productId: dto.productId ?? undefined, categoryId: dto.categoryId ?? undefined },
  }),
  ...(dto.segmentCode !== undefined && { segmentCode: dto.segmentCode ?? undefined }),
  ...(dto.validFrom !== undefined && { validFrom: new Date(dto.validFrom) }),
  ...(dto.validUntil !== undefined && {
    validUntil: dto.validUntil === null ? undefined : new Date(dto.validUntil),
  }),
  ...(dto.priority !== undefined && { priority: dto.priority }),
  ...(dto.stackable !== undefined && { stackable: dto.stackable }),
  ...(dto.timeWindows !== undefined && { windows: dto.timeWindows }),
});
