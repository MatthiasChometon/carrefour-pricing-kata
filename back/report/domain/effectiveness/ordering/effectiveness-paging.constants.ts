import type { EffectivenessSort, SortOrder } from './effectiveness-sort.ts';

/** What a report of the effectiveness shows when the request leaves it open. */
export const DEFAULT_SORT: EffectivenessSort = 'revenue';

export const DEFAULT_ORDER: SortOrder = 'desc';

export const FIRST_PAGE = 1;

/** Far past any real catalogue: only keeps the offset of the SQL page an ordinary integer. */
export const MAX_PAGE = 1_000_000;

export const MIN_PAGE_SIZE = 1;

export const DEFAULT_PAGE_SIZE = 20;

export const MAX_PAGE_SIZE = 100;
