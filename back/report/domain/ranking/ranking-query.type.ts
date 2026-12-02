import type { EffectivenessSort } from '../effectiveness/ordering/effectiveness-sort.ts';
import type { ReportPeriod } from '../period/report-period.type.ts';

/** The `limit` best and worst rules on `metric` over the period. */
export type RankingQuery = {
  period: ReportPeriod;
  metric: EffectivenessSort;
  limit: number;
};
