import type { EffectivenessSort } from './effectiveness-sort.ts';
import type { ReportPeriod } from './report-period.type.ts';

/** The `limit` best and worst rules on `metric` over the period. */
export type RankingQuery = {
  period: ReportPeriod;
  metric: EffectivenessSort;
  limit: number;
};
