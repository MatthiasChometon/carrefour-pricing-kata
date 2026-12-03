import { z } from 'zod';
import { PRICING_RULE_KINDS, type PricingRuleKind } from '@/shared/pricing-vocabulary/rule-kind';
import { SORT_ORDERS, type SortOrder } from '@/shared/url-params/sort-order';
import { addDays, isDay } from '@/shared/format/paris-time';
import { REPORT_METRICS, type ReportMetric } from '../report.type';

/** The default period: the last 30 Paris days, today included. */
export const DEFAULT_PERIOD_DAYS = 30;

/** The API refuses longer periods. */
export const MAX_PERIOD_DAYS = 366;

export const REPORT_PAGE_SIZE = 20;

/** What the top and flop rank on by default, as the API does: stacking earns no credit there. */
export const DEFAULT_REPORT_METRIC: ReportMetric = 'attributedRevenue';

/**
 * The dashboard as the URL describes it. `from` and `to` are Paris days, both included, as people
 * read a period; `rule` is the rule whose trend and uplift are shown.
 */
export type ReportParams = {
  from: string;
  to: string;
  segment?: string;
  kind?: PricingRuleKind;
  sort: ReportMetric;
  order: SortOrder;
  page: number;
  metric: ReportMetric;
  rule?: number;
  /** The URL asked for a period the API refuses: the default one is shown instead. */
  periodReset: boolean;
};

type SearchParams = Record<string, string | string[] | undefined>;

const SEGMENT_CODE = /^[a-z0-9_]{1,30}$/;

const PARAMS = {
  day: z.string().refine(isDay),
  segment: z.string().regex(SEGMENT_CODE),
  kind: z.enum(PRICING_RULE_KINDS),
  metric: z.enum(REPORT_METRICS),
  order: z.enum(SORT_ORDERS),
  page: z.coerce.number().int().min(1).max(1_000_000),
  rule: z.coerce.number().int().min(1).max(2_147_483_647),
};

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const read = <T>(schema: z.ZodType<T>, value: string | string[] | undefined): T | undefined => {
  const parsed = schema.safeParse(first(value));
  return parsed.success ? parsed.data : undefined;
};

/** Days from `from` to `to`, both included: 1 for a single day. */
export const periodLength = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

export const defaultPeriod = (today: string): { from: string; to: string } => ({
  from: addDays(today, 1 - DEFAULT_PERIOD_DAYS),
  to: today,
});

const readPeriod = (
  search: SearchParams,
  today: string,
): { from: string; to: string; periodReset: boolean } => {
  const asked = { from: first(search.from), to: first(search.to) };
  if (asked.from === undefined && asked.to === undefined) {
    return { ...defaultPeriod(today), periodReset: false };
  }
  const from = read(PARAMS.day, asked.from);
  const to = read(PARAMS.day, asked.to) ?? today;
  if (
    from === undefined ||
    periodLength(from, to) < 1 ||
    periodLength(from, to) > MAX_PERIOD_DAYS
  ) {
    return { ...defaultPeriod(today), periodReset: true };
  }
  return { from, to, periodReset: false };
};

/** Reads the dashboard state from the search params; a wrong value takes its default. */
export const parseReportParams = (search: SearchParams, today: string): ReportParams => {
  const segment = read(PARAMS.segment, search.segment);
  const kind = read(PARAMS.kind, search.kind);
  const rule = read(PARAMS.rule, search.rule);
  return {
    ...readPeriod(search, today),
    ...(segment === undefined ? {} : { segment }),
    ...(kind === undefined ? {} : { kind }),
    sort: read(PARAMS.metric, search.sort) ?? 'revenue',
    order: read(PARAMS.order, search.order) ?? 'desc',
    page: read(PARAMS.page, search.page) ?? 1,
    metric: read(PARAMS.metric, search.metric) ?? DEFAULT_REPORT_METRIC,
    ...(rule === undefined ? {} : { rule }),
  };
};

/** The search params of a dashboard state; the period is always written so a link keeps it. */
export const reportQuery = (params: ReportParams): Record<string, string> => {
  const query: Record<string, string> = { from: params.from, to: params.to };
  if (params.segment !== undefined) query.segment = params.segment;
  if (params.kind !== undefined) query.kind = params.kind;
  if (params.sort !== 'revenue') query.sort = params.sort;
  if (params.order !== 'desc') query.order = params.order;
  if (params.page !== 1) query.page = String(params.page);
  if (params.metric !== DEFAULT_REPORT_METRIC) query.metric = params.metric;
  if (params.rule !== undefined) query.rule = String(params.rule);
  return query;
};

/** Sorting by a column: highest first, then the other way round on a second click. */
export const reportSortedBy = (params: ReportParams, sort: ReportMetric): ReportParams => ({
  ...params,
  sort,
  order: params.sort === sort && params.order === 'desc' ? 'asc' : 'desc',
  page: 1,
});
