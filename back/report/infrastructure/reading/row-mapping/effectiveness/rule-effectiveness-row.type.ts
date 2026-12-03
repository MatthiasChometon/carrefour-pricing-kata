/** pg returns bigint and numeric as strings; the page columns are null past the last page. */
export type RuleEffectivenessRow = {
  total: string;
  pricing_rule_id: string | null;
  name: string;
  kind: string;
  status: string;
  segment_code: string | null;
  lines: string;
  units: string;
  revenue_cents: string;
  attributed_revenue_cents: string;
  discount_cents: string;
  sales: string;
  average_basket_cents: string | null;
  eligible_sales: string;
  usage_rate: string | null;
};
