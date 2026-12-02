import type { NewPricingRuleInput } from '../../domain/rule/definition/pricing-rule-definition-input.type.ts';
import type { CreatePricingRuleDto } from '../dto/create/create-pricing-rule.dto.ts';
import { toDiscount } from './to-discount.ts';

/** Fields left out stay absent: the domain applies its own defaults (`PRICING_RULE_DEFAULTS`). */
export const toDefinitionInput = (dto: CreatePricingRuleDto): NewPricingRuleInput => ({
  name: dto.name,
  description: dto.description ?? undefined,
  discount: toDiscount(dto),
  target: { productId: dto.productId ?? undefined, categoryId: dto.categoryId ?? undefined },
  segmentCode: dto.segmentCode ?? undefined,
  validFrom: new Date(dto.validFrom),
  validUntil: dto.validUntil == null ? undefined : new Date(dto.validUntil),
  ...(dto.priority !== undefined && { priority: dto.priority }),
  ...(dto.stackable !== undefined && { stackable: dto.stackable }),
  ...(dto.timeWindows !== undefined && { windows: dto.timeWindows }),
});
