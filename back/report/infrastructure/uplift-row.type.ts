/** pg returns bigint and numeric as strings. */
export type UpliftRow = {
  period_revenue_cents: string;
  reference_revenue_cents: string;
  uplift_rate: string | null;
};
