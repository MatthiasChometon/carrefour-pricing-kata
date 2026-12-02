import type { AppliedRule, QuoteLine } from '../quote.type';

/**
 * Why a line costs what it costs, in the terms of ADR 0013:
 * - `noRule`: no rule in force gave anything off this line;
 * - `single`: one rule won (it was alone, or its outcome beat the others);
 * - `chain`: stackable rules combined, each on what the previous ones left;
 * `free` says whether the discounts used up the whole line.
 */
export type LineExplanation =
  | { kind: 'noRule' }
  | { kind: 'single'; rule: AppliedRule; free: boolean }
  | { kind: 'chain'; rules: readonly AppliedRule[]; free: boolean };

export const explainLine = (line: QuoteLine): LineExplanation => {
  const [first, ...others] = line.appliedRules;
  if (first === undefined) {
    return { kind: 'noRule' };
  }
  const free = line.totalCents === 0;
  return others.length === 0
    ? { kind: 'single', rule: first, free }
    : { kind: 'chain', rules: line.appliedRules, free };
};
