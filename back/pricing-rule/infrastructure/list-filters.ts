import type { PricingRuleQuery } from '../domain/pricing-rule-query.type.ts';

export type ListFilters = { where: string; values: unknown[] };

const PARIS = `'Europe/Paris'`;

/**
 * The WHERE clause of the rule list, built only from the filters present so that each
 * combination gets its own plan; values always go through placeholders.
 */
export const toListFilters = (query: PricingRuleQuery): ListFilters => {
  const values: unknown[] = [];
  const placeholder = (value: unknown): string => `$${String(values.push(value))}`;
  const conditions: string[] = [];
  if (query.status !== undefined) {
    conditions.push(`r.status = ${placeholder(query.status)}`);
  }
  if (query.kind !== undefined) {
    conditions.push(`r.kind = ${placeholder(query.kind)}`);
  }
  if (query.productId !== undefined) {
    conditions.push(`r.product_id = ${placeholder(query.productId)}`);
  }
  if (query.categoryId !== undefined) {
    conditions.push(`r.category_id = ${placeholder(query.categoryId)}`);
  }
  if (query.segmentCode !== undefined) {
    conditions.push(`r.segment_code = ${placeholder(query.segmentCode)}`);
  }
  if (query.activeAt !== undefined) {
    conditions.push(inForceAt(placeholder(query.activeAt)));
  }
  return {
    where: conditions.length === 0 ? '' : `where ${conditions.join(' and ')}`,
    values,
  };
};

/** Active, inside its half-open period and, when it has windows, inside one of them (Paris). */
const inForceAt = (instant: string): string => `(
    r.status = 'active'
    and r.valid_from <= ${instant}::timestamptz
    and (r.valid_until is null or r.valid_until > ${instant}::timestamptz)
    and (
      not exists (select 1 from pricing_rule_time_window w where w.pricing_rule_id = r.id)
      or exists (
        select 1 from pricing_rule_time_window w
        where w.pricing_rule_id = r.id
          and w.iso_weekday = extract(isodow from ${instant}::timestamptz at time zone ${PARIS})::smallint
          and w.starts_at <= (${instant}::timestamptz at time zone ${PARIS})::time
          and w.ends_at > (${instant}::timestamptz at time zone ${PARIS})::time
      )
    )
  )`;
