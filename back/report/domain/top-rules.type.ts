import type { EffectivenessSort } from './effectiveness-sort.ts';
import type { ReportPeriod } from './report-period.type.ts';
import type { RuleEffectiveness } from './rule-effectiveness.type.ts';

/** The best rules on a metric, and the worst (unused rules first, with their zeros). */
export type TopRules = {
  period: ReportPeriod;
  metric: EffectivenessSort;
  top: RuleEffectiveness[];
  flop: RuleEffectiveness[];
};
