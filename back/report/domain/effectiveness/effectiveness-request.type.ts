import type { EffectivenessSort, SortOrder } from './effectiveness-sort.ts';
import type { RequestedPeriod } from '../period/requested-period.type.ts';

export type EffectivenessRequest = RequestedPeriod & {
  segmentCode?: string;
  kind?: string;
  sort: EffectivenessSort;
  order: SortOrder;
  page: number;
  pageSize: number;
};
