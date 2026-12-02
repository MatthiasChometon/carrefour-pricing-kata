import type { EffectivenessSort, SortOrder } from './effectiveness-sort.ts';
import type { ReportPeriod } from '../period/report-period.type.ts';

/** Rules whose validity overlaps the period, measured on its receipts. */
export type EffectivenessQuery = {
  period: ReportPeriod;
  /** Only the receipts of this customer segment. */
  segmentCode?: string;
  /** Only the rules of this kind. */
  kind?: string;
  sort: EffectivenessSort;
  order: SortOrder;
  page: number;
  pageSize: number;
};
