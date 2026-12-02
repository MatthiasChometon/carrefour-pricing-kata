import type { EffectivenessSort } from '../effectiveness/ordering/effectiveness-sort.ts';
import type { RequestedPeriod } from '../period/requested-period.type.ts';

export type TopRulesRequest = RequestedPeriod & {
  metric?: EffectivenessSort;
  limit?: number;
};
