import type { EffectivenessSort } from '../effectiveness/ordering/effectiveness-sort.ts';

/**
 * What the top and flop rules are ranked on when the request leaves it open: the attributed
 * revenue, which does not favour the rules that stack (ADR 0027).
 */
export const DEFAULT_RANKING_METRIC: EffectivenessSort = 'attributedRevenue';

/** Rules in each list. */
export const DEFAULT_TOP_LIMIT = 5;

export const MIN_TOP_LIMIT = 1;

export const MAX_TOP_LIMIT = 50;
