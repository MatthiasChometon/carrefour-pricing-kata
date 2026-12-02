import type { ReportPeriod } from '../period/report-period.type.ts';
import type { RuleEffectiveness } from './rule-effectiveness.type.ts';

export type EffectivenessPage = {
  period: ReportPeriod;
  items: RuleEffectiveness[];
  page: number;
  pageSize: number;
  /** Rules matching the filters, all pages together. */
  total: number;
};
