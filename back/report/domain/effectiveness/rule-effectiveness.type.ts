import type {
  ReportedRuleKind,
  ReportedRuleStatus,
} from '../directory/reported-rule-vocabulary.ts';
import type { RuleMetrics } from './rule-metrics.type.ts';

/** One rule and what it did over the period. */
export type RuleEffectiveness = RuleMetrics & {
  ruleId: number;
  name: string;
  kind: ReportedRuleKind;
  status: ReportedRuleStatus;
  segmentCode: string | null;
};
