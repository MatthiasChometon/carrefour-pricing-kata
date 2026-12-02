import type { PricingRuleSnapshot } from '../../domain/rule/pricing-rule-snapshot.type.ts';

/**
 * The one list of the columns a rule writes, each with the snapshot value it stores; the columns
 * of the other kinds and the other target are null. Inserts, updates and the select list are all
 * derived from it, so they cannot drift apart.
 */
export const WRITTEN_COLUMNS: Readonly<Record<string, (rule: PricingRuleSnapshot) => unknown>> = {
  name: (rule) => rule.name,
  description: (rule) => rule.description ?? null,
  kind: (rule) => rule.discount.kind,
  percentage_off: ({ discount }) =>
    discount.kind === 'percentage' ? discount.percentageOff : null,
  amount_off_cents: ({ discount }) =>
    discount.kind === 'fixed_amount' ? discount.amountOffCents : null,
  buy_quantity: ({ discount }) => (discount.kind === 'buy_x_get_y' ? discount.buyQuantity : null),
  get_quantity: ({ discount }) => (discount.kind === 'buy_x_get_y' ? discount.getQuantity : null),
  product_id: ({ target }) => (target.type === 'product' ? target.productId : null),
  category_id: ({ target }) => (target.type === 'category' ? target.categoryId : null),
  segment_code: (rule) => rule.segmentCode ?? null,
  valid_from: (rule) => rule.validFrom,
  valid_until: (rule) => rule.validUntil ?? null,
  priority: (rule) => rule.priority,
  stackable: (rule) => rule.stackable,
  status: (rule) => rule.status,
};

/**
 * Set by the store: the identity, the optimistic lock and the instants, all stamped with `now()`,
 * the time of the writing transaction (`activated_at` and `archived_at` by the status UPDATE,
 * migration 0010).
 */
const STORE_COLUMNS = ['id', 'version', 'created_at', 'updated_at', 'activated_at', 'archived_at'];

/**
 * The select list of a `PricingRuleRow` (table alias `r`), its time windows aggregated in the
 * order the domain keeps them. `left(time::text, 5)` gives `HH:MM` and keeps `24:00`.
 */
export const PRICING_RULE_SELECT = `
  ${[...STORE_COLUMNS, ...Object.keys(WRITTEN_COLUMNS)].map((column) => `r.${column}`).join(', ')},
  coalesce(
    (select json_agg(
        json_build_object(
          'iso_weekday', w.iso_weekday,
          'starts_at', left(w.starts_at::text, 5),
          'ends_at', left(w.ends_at::text, 5)
        ) order by w.iso_weekday, w.starts_at)
     from pricing_rule_time_window w
     where w.pricing_rule_id = r.id),
    '[]'
  ) as windows`;
