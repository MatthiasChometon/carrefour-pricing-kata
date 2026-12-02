import { SqlWhereBuilder } from '../../../shared/infrastructure/database/sql-where/sql-where-builder.ts';
import type { SqlWhere } from '../../../shared/infrastructure/database/sql-where/sql-where.type.ts';
import { ruleInForceAt } from '../rule-in-force-at.ts';
import type { PricingRuleQuery } from '../../domain/listing/pricing-rule-query.type.ts';

/**
 * The WHERE clause of the rule list, built only from the filters present so that each
 * combination gets its own plan; values always go through placeholders.
 */
export const toListFilters = (query: PricingRuleQuery): SqlWhere => {
  const builder = new SqlWhereBuilder();
  if (query.status !== undefined) {
    builder.and(`r.status = ${builder.param(query.status)}`);
  }
  if (query.kind !== undefined) {
    builder.and(`r.kind = ${builder.param(query.kind)}`);
  }
  if (query.productId !== undefined) {
    builder.and(`r.product_id = ${builder.param(query.productId)}`);
  }
  if (query.categoryId !== undefined) {
    builder.and(`r.category_id = ${builder.param(query.categoryId)}`);
  }
  if (query.segmentCode !== undefined) {
    builder.and(`r.segment_code = ${builder.param(query.segmentCode)}`);
  }
  if (query.activeAt !== undefined) {
    builder.and(ruleInForceAt('r', builder.param(query.activeAt)));
  }
  return builder.build();
};
