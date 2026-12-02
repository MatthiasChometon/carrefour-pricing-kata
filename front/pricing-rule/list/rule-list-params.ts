import { z } from 'zod';
import { PRICING_RULE_KINDS, type PricingRuleKind } from '@/shared/pricing-vocabulary/rule-kind';
import {
  PRICING_RULE_STATUSES,
  type PricingRuleStatus,
} from '@/shared/pricing-vocabulary/rule-status';
import { SORT_ORDERS, type SortOrder } from '@/shared/url-params/sort-order';

export const RULE_SORTS = ['priority', 'name', 'validFrom', 'updatedAt'] as const;

export type RuleSort = (typeof RULE_SORTS)[number];

export const RULE_PAGE_SIZE = 20;

/** The rule list as the URL describes it: what a shared or reloaded link shows again. */
export type RuleListParams = {
  status?: PricingRuleStatus;
  kind?: PricingRuleKind;
  segment?: string;
  sort: RuleSort;
  order: SortOrder;
  page: number;
};

export const DEFAULT_RULE_LIST: RuleListParams = { sort: 'priority', order: 'desc', page: 1 };

type SearchParams = Record<string, string | string[] | undefined>;

const SEGMENT_CODE = /^[a-z0-9_]{1,30}$/;

// Each parameter on its own: a wrong one is dropped, the others still apply.
const PARAMS = {
  status: z.enum(PRICING_RULE_STATUSES),
  kind: z.enum(PRICING_RULE_KINDS),
  segment: z.string().regex(SEGMENT_CODE),
  sort: z.enum(RULE_SORTS),
  order: z.enum(SORT_ORDERS),
  page: z.coerce.number().int().min(1).max(1_000_000),
};

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const read = <T>(schema: z.ZodType<T>, value: string | string[] | undefined): T | undefined => {
  const parsed = schema.safeParse(first(value));
  return parsed.success ? parsed.data : undefined;
};

/** Reads the list state from the search params; a missing or wrong value takes its default. */
export const parseRuleListParams = (search: SearchParams): RuleListParams => {
  const status = read(PARAMS.status, search.status);
  const kind = read(PARAMS.kind, search.kind);
  const segment = read(PARAMS.segment, search.segment);
  return {
    ...(status === undefined ? {} : { status }),
    ...(kind === undefined ? {} : { kind }),
    ...(segment === undefined ? {} : { segment }),
    sort: read(PARAMS.sort, search.sort) ?? DEFAULT_RULE_LIST.sort,
    order: read(PARAMS.order, search.order) ?? DEFAULT_RULE_LIST.order,
    page: read(PARAMS.page, search.page) ?? DEFAULT_RULE_LIST.page,
  };
};

/** The search params of a list state, defaults left out so URLs stay short. */
export const ruleListQuery = (params: RuleListParams): Record<string, string> => {
  const query: Record<string, string> = {};
  if (params.status !== undefined) query.status = params.status;
  if (params.kind !== undefined) query.kind = params.kind;
  if (params.segment !== undefined) query.segment = params.segment;
  if (params.sort !== DEFAULT_RULE_LIST.sort) query.sort = params.sort;
  if (params.order !== DEFAULT_RULE_LIST.order) query.order = params.order;
  if (params.page !== DEFAULT_RULE_LIST.page) query.page = String(params.page);
  return query;
};

/** Sorting by a column: first click descending for priority and dates, ascending for names. */
export const sortedBy = (params: RuleListParams, sort: RuleSort): RuleListParams => {
  const firstOrder: SortOrder = sort === 'name' ? 'asc' : 'desc';
  const order: SortOrder =
    params.sort === sort ? (params.order === 'asc' ? 'desc' : 'asc') : firstOrder;
  return { ...params, sort, order, page: 1 };
};
