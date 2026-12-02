import type { DiscountValue } from '../../domain/discount/discount-value.type.ts';
import { PRICING_RULE_KINDS } from '../../domain/discount/pricing-rule-kind.ts';
import { PricingRule } from '../../domain/rule/pricing-rule.ts';
import type { RuleTargetValue } from '../../domain/scope/rule-target-value.type.ts';
import { PRICING_RULE_STATUSES } from '../../domain/status/pricing-rule-status.ts';
import { requiredColumn } from '../../../shared/infrastructure/database/rows/required-column.ts';
import { oneOf, wholeNumber } from '../../../shared/infrastructure/database/rows/parse-column.ts';
import type { PricingRuleRow } from './pricing-rule-row.type.ts';

/**
 * Row to aggregate: each column is parsed (enums checked, bigint and numeric turned into
 * numbers), then the aggregate is reconstituted without revalidating the business rules, which
 * the table constraints already hold.
 */
export const toPricingRule = (row: PricingRuleRow): PricingRule =>
  PricingRule.reconstitute({
    id: wholeNumber(row.id, 'id'),
    name: row.name,
    description: row.description ?? undefined,
    discount: toDiscount(row),
    target: toTarget(row),
    segmentCode: row.segment_code ?? undefined,
    validFrom: row.valid_from,
    validUntil: row.valid_until ?? undefined,
    priority: row.priority,
    stackable: row.stackable,
    windows: row.windows.map((window) => ({
      isoWeekday: window.iso_weekday,
      startsAt: window.starts_at,
      endsAt: window.ends_at,
    })),
    status: oneOf(PRICING_RULE_STATUSES, row.status, 'status'),
    version: row.version,
    activatedAt: row.activated_at ?? undefined,
    archivedAt: row.archived_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

/** The table CHECK constraints set exactly the columns of the kind: a null there is a bug. */
const toDiscount = (row: PricingRuleRow): DiscountValue => {
  const kind = oneOf(PRICING_RULE_KINDS, row.kind, 'kind');
  if (kind === 'percentage') {
    const percentageOff = Number(requiredColumn(row.percentage_off, 'percentage_off'));
    return { kind, percentageOff };
  }
  if (kind === 'fixed_amount') {
    return { kind, amountOffCents: requiredColumn(row.amount_off_cents, 'amount_off_cents') };
  }
  return {
    kind,
    buyQuantity: requiredColumn(row.buy_quantity, 'buy_quantity'),
    getQuantity: requiredColumn(row.get_quantity, 'get_quantity'),
  };
};

const toTarget = (row: PricingRuleRow): RuleTargetValue =>
  row.product_id === null
    ? { type: 'category', categoryId: requiredColumn(row.category_id, 'category_id') }
    : { type: 'product', productId: wholeNumber(row.product_id, 'product_id') };
