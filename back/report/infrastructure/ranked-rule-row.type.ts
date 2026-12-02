import type { RuleEffectivenessRow } from './rule-effectiveness-row.type.ts';

/** A rule of the ranking, with its place from the top and from the bottom (1 = first). */
export type RankedRuleRow = Omit<RuleEffectivenessRow, 'total'> & {
  top_rank: string;
  flop_rank: string;
};
