import type { RuleMetrics } from './rule-metrics.type.ts';

/** One rule and what it did over the period. */
export type RuleEffectiveness = RuleMetrics & {
  ruleId: number;
  name: string;
  kind: string;
  status: string;
  segmentCode: string | null;
};
