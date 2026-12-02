import type { PricingRuleDefinition } from '../../domain/rule/pricing-rule-definition.type.ts';

/**
 * The 14 column values of a definition, in the order of `DEFINITION_COLUMNS`; the columns of the
 * other kinds and the other target are null.
 */
export const toDefinitionValues = (definition: PricingRuleDefinition): unknown[] => {
  const { discount, target } = definition;
  return [
    definition.name,
    definition.description ?? null,
    discount.kind,
    discount.kind === 'percentage' ? discount.percentageOff : null,
    discount.kind === 'fixed_amount' ? discount.amountOffCents : null,
    discount.kind === 'buy_x_get_y' ? discount.buyQuantity : null,
    discount.kind === 'buy_x_get_y' ? discount.getQuantity : null,
    target.type === 'product' ? target.productId : null,
    target.type === 'category' ? target.categoryId : null,
    definition.segmentCode ?? null,
    definition.validFrom,
    definition.validUntil ?? null,
    definition.priority,
    definition.stackable,
  ];
};

export const DEFINITION_COLUMNS = [
  'name',
  'description',
  'kind',
  'percentage_off',
  'amount_off_cents',
  'buy_quantity',
  'get_quantity',
  'product_id',
  'category_id',
  'segment_code',
  'valid_from',
  'valid_until',
  'priority',
  'stackable',
] as const;
