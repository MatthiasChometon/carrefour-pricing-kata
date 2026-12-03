import type { RuleReach } from './rule-reach.type.ts';

/**
 * A rule and the active rules that may meet it: those that reach its category and whose validity
 * has not ended. Which of them really meet it is for `shadowingOf` to decide.
 */
export type ShadowingScene = {
  subject: RuleReach;
  candidates: RuleReach[];
};
