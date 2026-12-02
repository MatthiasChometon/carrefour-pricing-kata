import { MIN_PRIORITY } from '../../ranking/priority.ts';

/**
 * What a new rule gets when the manager leaves it out: the lowest priority, not stackable (it
 * competes with the other rules of the line) and no time window (any time of its period).
 */
export const PRICING_RULE_DEFAULTS = {
  priority: MIN_PRIORITY,
  stackable: false,
  windows: [],
} as const satisfies { priority: number; stackable: boolean; windows: readonly never[] };
