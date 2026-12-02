import type { EffectivenessPage } from '../domain/effectiveness/effectiveness-page.type.ts';
import type { ExportSummary } from '../domain/export/export-summary.type.ts';
import type { RuleDailyStats } from '../domain/daily-stats/rule-daily-stats.type.ts';
import type { RuleUplift } from '../domain/uplift/rule-uplift.type.ts';
import type { TopRules } from '../domain/ranking/top-rules.type.ts';

/** Instants travel as ISO 8601 strings in UTC. */
export type PeriodResponse = { from: string; to: string };

export type EffectivenessPageResponse = Omit<EffectivenessPage, 'period'> & {
  period: PeriodResponse;
};

export type TopRulesResponse = Omit<TopRules, 'period'> & { period: PeriodResponse };

export type RuleDailyStatsResponse = Omit<RuleDailyStats, 'refreshedAt'> & {
  refreshedAt: string;
};

export type RuleUpliftResponse = Omit<RuleUplift, 'period' | 'reference'> & {
  period: PeriodResponse;
  reference: PeriodResponse;
};

export type ExportSummaryResponse = Omit<ExportSummary, 'exportedAt'> & { exportedAt: string };
