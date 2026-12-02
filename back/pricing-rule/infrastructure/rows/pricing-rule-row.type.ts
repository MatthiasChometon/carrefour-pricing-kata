/**
 * A rule as node-postgres returns it, before any parsing: bigint and numeric come back as
 * strings, enums as text. Nothing here is typed with the domain: `toPricingRule` checks it.
 */
export type PricingRuleRow = {
  id: string;
  name: string;
  description: string | null;
  kind: string;
  percentage_off: string | null;
  amount_off_cents: number | null;
  buy_quantity: number | null;
  get_quantity: number | null;
  product_id: string | null;
  category_id: number | null;
  segment_code: string | null;
  valid_from: Date;
  valid_until: Date | null;
  priority: number;
  stackable: boolean;
  status: string;
  version: number;
  activated_at: Date | null;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
  /** Aggregated as JSON, column names kept. */
  windows: TimeWindowRow[];
};

export type TimeWindowRow = { iso_weekday: number; starts_at: string; ends_at: string };
