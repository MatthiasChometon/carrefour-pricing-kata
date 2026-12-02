import { ruleInForceAt } from '../../shared/infrastructure/database/rule-in-force-at.ts';
import type { PricingRuleQuery } from '../domain/pricing-rule-query.type.ts';

export type ListFilters = { where: string; values: unknown[] };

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
    conditions.push(ruleInForceAt('r', placeholder(query.activeAt)));
  }
  return {
    where: conditions.length === 0 ? '' : `where ${conditions.join(' and ')}`,
    values,
  };
};
