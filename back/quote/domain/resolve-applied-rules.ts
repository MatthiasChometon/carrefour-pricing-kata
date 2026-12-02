import type { AppliedRule } from './applied-rule.type.ts';
import type { CandidateRule } from './candidate-rule.type.ts';
import { discountAmount } from './discount-amount.ts';
import type { LinePricing } from './line-pricing.type.ts';

type RankedCandidate = { rule: CandidateRule; discountCents: number };

/**
 * Conflict resolution for one line (ADR 0013). Candidates that take nothing off this line (a buy
 * 2 get 1 on 2 units) are not contenders. The others are ranked by priority, then by what they
 * take off the whole line, then by id. A non-stackable leader applies alone. A stackable leader
 * applies with every other stackable candidate, in rank order, each on the amount the previous
 * ones left; the non-stackable candidates are then ignored. The line never goes below zero.
 */
export const resolveAppliedRules = (
  line: LinePricing,
  candidates: readonly CandidateRule[],
): AppliedRule[] => {
  const [leader, ...others] = rank(line, candidates);
  if (leader === undefined) {
    return [];
  }
  if (!leader.rule.stackable) {
    return [toAppliedRule(leader.rule, leader.discountCents)];
  }
  return stack(line, [leader.rule, ...others.map(({ rule }) => rule).filter(isStackable)]);
};

const rank = (line: LinePricing, candidates: readonly CandidateRule[]): RankedCandidate[] => {
  const baseTotalCents = line.unitPriceCents * line.quantity;
  return candidates
    .map((rule) => ({ rule, discountCents: discountAmount(rule.discount, line, baseTotalCents) }))
    .filter(({ discountCents }) => discountCents > 0)
    .sort(
      (left, right) =>
        right.rule.priority - left.rule.priority ||
        right.discountCents - left.discountCents ||
        left.rule.id - right.rule.id,
    );
};

/** Each rule on what is left; one that finds nothing left to take off is not applied. */
const stack = (line: LinePricing, rules: readonly CandidateRule[]): AppliedRule[] => {
  let amountLeftCents = line.unitPriceCents * line.quantity;
  const applied: AppliedRule[] = [];
  for (const rule of rules) {
    const discountCents = discountAmount(rule.discount, line, amountLeftCents);
    if (discountCents > 0) {
      applied.push(toAppliedRule(rule, discountCents));
      amountLeftCents -= discountCents;
    }
  }
  return applied;
};

const isStackable = (rule: CandidateRule): boolean => rule.stackable;

const toAppliedRule = (rule: CandidateRule, discountCents: number): AppliedRule => ({
  id: rule.id,
  name: rule.name,
  kind: rule.discount.kind,
  discountCents,
});
