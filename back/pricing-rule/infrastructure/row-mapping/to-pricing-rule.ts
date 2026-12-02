import type { Discount } from '../../domain/discount/discount.type.ts';
import type { PricingRule } from '../../domain/rule/pricing-rule.type.ts';
import type { RuleTarget } from '../../domain/scope/rule-target.type.ts';
import type { PricingRuleRow } from './pricing-rule-row.type.ts';

/** Row to aggregate. The table CHECK constraints guarantee the columns of each kind are set. */
export const toPricingRule = (row: PricingRuleRow): PricingRule => ({
  id: Number(row.id),
  name: row.name,
  description: row.description ?? undefined,
  discount: toDiscount(row),
  target: toTarget(row),
  segmentCode: row.segment_code ?? undefined,
  validFrom: row.valid_from,
  validUntil: row.valid_until ?? undefined,
  priority: row.priority,
  stackable: row.stackable,
  windows: row.windows,
  status: row.status,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toDiscount = (row: PricingRuleRow): Discount => {
  switch (row.kind) {
    case 'percentage':
      return { kind: 'percentage', percentageOff: Number(row.percentage_off) };
    case 'fixed_amount':
      return { kind: 'fixed_amount', amountOffCents: Number(row.amount_off_cents) };
    case 'buy_x_get_y':
      return {
        kind: 'buy_x_get_y',
        buyQuantity: Number(row.buy_quantity),
        getQuantity: Number(row.get_quantity),
      };
  }
};

const toTarget = (row: PricingRuleRow): RuleTarget =>
  row.product_id === null
    ? { type: 'category', categoryId: Number(row.category_id) }
    : { type: 'product', productId: Number(row.product_id) };
