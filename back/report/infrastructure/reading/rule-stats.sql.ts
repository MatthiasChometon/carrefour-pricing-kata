/**
 * The rules measured by rule_effectiveness($1 from, $2 to, $3 segment), with what identifies
 * them, only of kind $4 when it is not null. Shared by the page and the ranking so that both
 * read the same figures; the caller wraps it in a `stats` CTE. The rule comes from
 * pricing_rule_reported, the view pricing-rule publishes for the reports (ADR 0026).
 */
export const RULE_STATS_SQL = `
  select rule.id as pricing_rule_id, rule.name, rule.kind, rule.status, rule.segment_code,
    effectiveness.lines, effectiveness.units, effectiveness.revenue_cents,
    effectiveness.attributed_revenue_cents, effectiveness.discount_cents, effectiveness.sales, effectiveness.average_basket_cents,
    effectiveness.eligible_sales, effectiveness.usage_rate
  from rule_effectiveness($1, $2, $3) as effectiveness
  join pricing_rule_reported as rule on rule.id = effectiveness.pricing_rule_id
  where $4::pricing_rule_kind is null or rule.kind = $4::pricing_rule_kind`;
