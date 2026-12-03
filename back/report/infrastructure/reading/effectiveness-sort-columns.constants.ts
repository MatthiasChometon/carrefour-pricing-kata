import type {
  EffectivenessSort,
  SortOrder,
} from '../../domain/effectiveness/ordering/effectiveness-sort.ts';

/** The only SQL ever spliced into the ORDER BY: fixed strings, picked by a validated key. */
export const SORT_COLUMNS: Readonly<Record<EffectivenessSort, string>> = {
  revenue: 'stats.revenue_cents',
  attributedRevenue: 'stats.attributed_revenue_cents',
  discount: 'stats.discount_cents',
  units: 'stats.units',
  usage: 'stats.usage_rate',
};

/**
 * Looks like an identity map, on purpose: the ORDER BY splices this literal, never the request's
 * text, so a value that slipped past validation still cannot reach the SQL.
 */
export const SORT_DIRECTIONS: Readonly<Record<SortOrder, string>> = {
  asc: 'asc',
  desc: 'desc',
};
