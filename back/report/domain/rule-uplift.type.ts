import type { ReportPeriod } from './report-period.type.ts';
import type { TargetedRevenue } from './targeted-revenue.type.ts';

/**
 * How the revenue of the targeted products moved against the reference period: a correlation,
 * not the causal effect of the rule. `upliftRate` is rounded to 4 decimals, null when the
 * reference revenue is zero.
 */
export type RuleUplift = TargetedRevenue & {
  ruleId: number;
  period: ReportPeriod;
  reference: ReportPeriod;
  upliftRate: number | null;
};
