import type { DiscountValue } from '../../domain/discount/discount-value.type.ts';
import { PRICING_RULE_KINDS } from '../../domain/discount/pricing-rule-kind.ts';
import { PricingRule } from '../../domain/rule/pricing-rule.ts';
import type { RuleTargetValue } from '../../domain/scope/rule-target-value.type.ts';
import type { TimeWindowValue } from '../../domain/scope/time-window-value.type.ts';
import { PRICING_RULE_STATUSES } from '../../domain/status/pricing-rule-status.ts';
import { requiredColumn } from '../../../shared/infrastructure/database/rows/required-column.ts';
import {
  finiteNumber,
  flag,
  instant,
  integer,
  oneOf,
  text,
  wholeNumber,
} from '../../../shared/infrastructure/database/rows/parse-column.ts';
import type { PricingRuleRow, TimeWindowRow } from './pricing-rule-row.type.ts';

const optional = <T>(value: T | null, parse: (present: T) => T): T | undefined =>
  value === null ? undefined : parse(value);

/**
 * Row to aggregate: every column is parsed (types and enums checked, bigint and numeric turned
 * into numbers, a non-finite percentage refused), then the aggregate is reconstituted without
 * revalidating the business rules, which the table constraints already hold.
 */
export const toPricingRule = (row: PricingRuleRow): PricingRule =>
  PricingRule.reconstitute({
    id: wholeNumber(row.id, 'id'),
    name: text(row.name, 'name'),
    description: optional(row.description, (value) => text(value, 'description')),
    discount: toDiscount(row),
    target: toTarget(row),
    segmentCode: optional(row.segment_code, (value) => text(value, 'segment_code')),
    validFrom: instant(row.valid_from, 'valid_from'),
    validUntil: optional(row.valid_until, (value) => instant(value, 'valid_until')),
    priority: integer(row.priority, 'priority'),
    stackable: flag(row.stackable, 'stackable'),
    windows: row.windows.map(toWindow),
    status: oneOf(PRICING_RULE_STATUSES, row.status, 'status'),
    version: integer(row.version, 'version'),
    activatedAt: optional(row.activated_at, (value) => instant(value, 'activated_at')),
    archivedAt: optional(row.archived_at, (value) => instant(value, 'archived_at')),
    createdAt: instant(row.created_at, 'created_at'),
    updatedAt: instant(row.updated_at, 'updated_at'),
  });

/** The table CHECK constraints set exactly the columns of the kind: a null there is a bug. */
const toDiscount = (row: PricingRuleRow): DiscountValue => {
  const kind = oneOf(PRICING_RULE_KINDS, row.kind, 'kind');
  if (kind === 'percentage') {
    const percentageOff = requiredColumn(row.percentage_off, 'percentage_off');
    return { kind, percentageOff: finiteNumber(percentageOff, 'percentage_off') };
  }
  if (kind === 'fixed_amount') {
    const amountOffCents = requiredColumn(row.amount_off_cents, 'amount_off_cents');
    return { kind, amountOffCents: integer(amountOffCents, 'amount_off_cents') };
  }
  return {
    kind,
    buyQuantity: integer(requiredColumn(row.buy_quantity, 'buy_quantity'), 'buy_quantity'),
    getQuantity: integer(requiredColumn(row.get_quantity, 'get_quantity'), 'get_quantity'),
  };
};

const toTarget = (row: PricingRuleRow): RuleTargetValue =>
  row.product_id === null
    ? {
        type: 'category',
        categoryId: integer(requiredColumn(row.category_id, 'category_id'), 'category_id'),
      }
    : { type: 'product', productId: wholeNumber(row.product_id, 'product_id') };

const toWindow = (window: TimeWindowRow): TimeWindowValue => ({
  isoWeekday: integer(window.iso_weekday, 'windows.iso_weekday'),
  startsAt: text(window.starts_at, 'windows.starts_at'),
  endsAt: text(window.ends_at, 'windows.ends_at'),
});
