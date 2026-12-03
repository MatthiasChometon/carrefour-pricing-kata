/** The metrics a report can be sorted on; anything else is refused before reaching SQL. */
export const EFFECTIVENESS_SORTS = [
  'revenue',
  'attributedRevenue',
  'discount',
  'units',
  'usage',
] as const;

export type EffectivenessSort = (typeof EFFECTIVENESS_SORTS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;

export type SortOrder = (typeof SORT_ORDERS)[number];
