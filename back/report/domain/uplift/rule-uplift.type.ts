import type { ReportPeriod } from '../period/report-period.type.ts';
import type { UpliftFigures } from './uplift-figures.type.ts';

/**
 * How the revenue of the targeted products moved against the reference period: a correlation,
 * not the causal effect of the rule.
 */
export type RuleUplift = UpliftFigures & {
  ruleId: number;
  period: ReportPeriod;
  reference: ReportPeriod;
};
