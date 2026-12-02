import type { EffectivenessSort } from './effectiveness-sort.ts';
import type { RequestedPeriod } from './requested-period.type.ts';

export type TopRulesRequest = RequestedPeriod & {
  metric: EffectivenessSort;
  limit: number;
};
