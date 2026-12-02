import type { RuleEffectiveness } from './rule-effectiveness.type.ts';

/** Best first, and worst first; a rule can be in both when few rules exist. */
export type Ranking = {
  top: RuleEffectiveness[];
  flop: RuleEffectiveness[];
};
