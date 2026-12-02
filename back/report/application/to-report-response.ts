import type { EffectivenessPage } from '../domain/effectiveness/effectiveness-page.type.ts';
import type { ExportSummary } from '../domain/export/export-summary.type.ts';
import type { ReportPeriod } from '../domain/period/report-period.type.ts';
import type { RuleDailyStats } from '../domain/daily-stats/rule-daily-stats.type.ts';
import type { RuleUplift } from '../domain/uplift/rule-uplift.type.ts';
import type { TopRules } from '../domain/ranking/top-rules.type.ts';
import type {
  EffectivenessPageResponse,
  ExportSummaryResponse,
  PeriodResponse,
  RuleDailyStatsResponse,
  RuleUpliftResponse,
  TopRulesResponse,
} from './report-response.type.ts';

const toPeriodResponse = ({ from, to }: ReportPeriod): PeriodResponse => ({
  from: from.toISOString(),
  to: to.toISOString(),
});

export const toEffectivenessPageResponse = (
  page: EffectivenessPage,
): EffectivenessPageResponse => ({ ...page, period: toPeriodResponse(page.period) });

export const toTopRulesResponse = (rules: TopRules): TopRulesResponse => ({
  ...rules,
  period: toPeriodResponse(rules.period),
});

export const toRuleDailyStatsResponse = (stats: RuleDailyStats): RuleDailyStatsResponse => ({
  ...stats,
  refreshedAt: stats.refreshedAt.toISOString(),
});

export const toRuleUpliftResponse = (uplift: RuleUplift): RuleUpliftResponse => ({
  ...uplift,
  period: toPeriodResponse(uplift.period),
  reference: toPeriodResponse(uplift.reference),
});

export const toExportSummaryResponse = (summary: ExportSummary): ExportSummaryResponse => ({
  ...summary,
  exportedAt: summary.exportedAt.toISOString(),
});
