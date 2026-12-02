import type { RuleEffectiveness } from '../effectiveness/rule-effectiveness.type.ts';

/** Best first, and worst first; a rule can be in both when few rules exist. */
export type Ranking = {
  top: RuleEffectiveness[];
  flop: RuleEffectiveness[];
};
