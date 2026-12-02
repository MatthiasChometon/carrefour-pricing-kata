import type { ReportedRuleKind } from '../directory/reported-rule-vocabulary.ts';
import type { RequestedPeriod } from '../period/requested-period.type.ts';
import type { EffectivenessSort, SortOrder } from './ordering/effectiveness-sort.ts';

/** The order and the page left out default to `effectiveness-paging.constants.ts`. */
export type EffectivenessRequest = RequestedPeriod & {
  segmentCode?: string;
  kind?: ReportedRuleKind;
  sort?: EffectivenessSort;
  order?: SortOrder;
  page?: number;
  pageSize?: number;
};
