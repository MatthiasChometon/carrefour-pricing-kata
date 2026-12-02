import type { PricingRuleDefinitionInput } from '../domain/rule/pricing-rule-definition.type.ts';
import type { CreatePricingRuleDto } from './dto/create/create-pricing-rule.dto.ts';
import { toDiscount } from './to-discount.ts';

export const toDefinitionInput = (dto: CreatePricingRuleDto): PricingRuleDefinitionInput => ({
  name: dto.name,
  description: dto.description ?? undefined,
  discount: toDiscount(dto),
  target: { productId: dto.productId ?? undefined, categoryId: dto.categoryId ?? undefined },
  segmentCode: dto.segmentCode ?? undefined,
  validFrom: new Date(dto.validFrom),
  validUntil: dto.validUntil == null ? undefined : new Date(dto.validUntil),
  priority: dto.priority ?? 0,
  stackable: dto.stackable ?? false,
  windows: dto.timeWindows ?? [],
});
