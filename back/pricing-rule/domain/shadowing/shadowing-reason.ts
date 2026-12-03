/**
 * Why an active rule can take a line from the rule shadowed: it ranks first on priority, or it
 * has the same priority and wins on the amount it takes off, then on the lower id (ADR 0013).
 */
export const SHADOWING_REASONS = ['higher_priority', 'same_priority'] as const;

export type ShadowingReason = (typeof SHADOWING_REASONS)[number];
