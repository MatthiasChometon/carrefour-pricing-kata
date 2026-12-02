import type { PricingRuleSnapshot } from '../../domain/rule/pricing-rule-snapshot.type.ts';
import { WRITTEN_COLUMNS } from '../rows/pricing-rule-columns.ts';

/** The written column names, in the order of `writtenValues`. */
export const WRITTEN_COLUMN_NAMES: readonly string[] = Object.keys(WRITTEN_COLUMNS);

/** The values of the written columns for `rule`, in the order of `WRITTEN_COLUMN_NAMES`. */
export const writtenValues = (rule: PricingRuleSnapshot): unknown[] =>
  Object.values(WRITTEN_COLUMNS).map((valueOf) => valueOf(rule));

/** `$from, $from+1, ...`: one placeholder per written column. */
export const writtenPlaceholders = (from: number): string[] =>
  WRITTEN_COLUMN_NAMES.map((_, index) => `$${String(index + from)}`);
