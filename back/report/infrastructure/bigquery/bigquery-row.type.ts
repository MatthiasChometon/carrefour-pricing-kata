/** A row of RULE_DAILY_STATS_FIELDS, written as one line of newline-delimited JSON. */
export type BigQueryRow = {
  sales_day: string;
  pricing_rule_id: number;
  segment_code: string;
  lines: number;
  units: number;
  revenue_cents: number;
  discount_cents: number;
  sales: number;
  basket_cents: number;
  eligible_sales: number;
  exported_at: string;
};
