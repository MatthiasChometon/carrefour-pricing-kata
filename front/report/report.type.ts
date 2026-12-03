import type { components } from '@/shared/api/schema';

type Schemas = components['schemas'];

export type RuleEffectiveness = Schemas['RuleEffectivenessDto'];
export type EffectivenessPage = Schemas['EffectivenessPageDto'];
export type TopRules = Schemas['TopRulesDto'];
export type RuleDailyStats = Schemas['RuleDailyStatsDto'];
export type DailyRuleStats = Schemas['DailyRuleStatsDto'];
export type RuleUplift = Schemas['RuleUpliftDto'];

/** What the effectiveness table sorts by and the top/flop ranks on. */
export const REPORT_METRICS = [
  'revenue',
  'attributedRevenue',
  'discount',
  'units',
  'usage',
] as const;

export type ReportMetric = (typeof REPORT_METRICS)[number];
