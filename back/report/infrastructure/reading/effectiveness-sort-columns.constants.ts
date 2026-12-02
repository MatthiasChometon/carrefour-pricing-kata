import type {
  EffectivenessSort,
  SortOrder,
} from '../../domain/effectiveness/effectiveness-sort.ts';

/** The only SQL ever spliced into the ORDER BY: fixed strings, picked by a validated key. */
export const SORT_COLUMNS: Readonly<Record<EffectivenessSort, string>> = {
  revenue: 'stats.revenue_cents',
  discount: 'stats.discount_cents',
  units: 'stats.units',
  usage: 'stats.usage_rate',
};

export const SORT_DIRECTIONS: Readonly<Record<SortOrder, string>> = {
  asc: 'asc',
  desc: 'desc',
};
