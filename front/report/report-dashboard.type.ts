import type { ApiResult } from '@/shared/api/api-result';
import type { EffectivenessPage, RuleDailyStats, RuleUplift, TopRules } from './report.type';

/** The rule whose daily trend and uplift are shown, and what the API answered for each. */
export type RuleFocus = {
  ruleId: number;
  name: string | undefined;
  daily: ApiResult<RuleDailyStats>;
  uplift: ApiResult<RuleUplift>;
};

/** Everything the dashboard shows; each part fails on its own. */
export type ReportDashboard = {
  effectiveness: ApiResult<EffectivenessPage>;
  top: ApiResult<TopRules>;
  focus: RuleFocus | undefined;
};
