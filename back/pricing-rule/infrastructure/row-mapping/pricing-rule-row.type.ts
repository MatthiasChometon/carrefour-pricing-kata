import type { PricingRuleKind } from '../../domain/rule/pricing-rule-kind.ts';
import type { PricingRuleStatus } from '../../domain/status/pricing-rule-status.ts';
import type { TimeWindow } from '../../domain/scope/time-window.type.ts';

/** A rule as node-postgres returns it: bigint and numeric come back as strings. */
export type PricingRuleRow = {
  id: string;
  name: string;
  description: string | null;
  kind: PricingRuleKind;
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
  status: PricingRuleStatus;
  version: number;
  created_at: Date;
  updated_at: Date;
  /** Aggregated as JSON, already in the domain shape. */
  windows: TimeWindow[];
};
