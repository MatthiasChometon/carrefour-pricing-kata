import type { AppliedRule } from './applied-rule.type.ts';
import type { CandidateRule } from '../candidates/candidate-rule.type.ts';
import { discountAmount } from './discount-amount.ts';
import type { LinePricing } from './line-pricing.type.ts';

type Contender = { rule: CandidateRule; discountCents: number };

/** One way to price the line: a non-stackable rule alone, or the chain of the stackable ones. */
type Outcome = { leader: CandidateRule; appliedRules: AppliedRule[]; discountCents: number };

/**
 * Conflict resolution for one line (ADR 0013). Candidates that take nothing off this line (a buy
 * 2 get 1 on 2 units) are not contenders. The outcomes compared are each non-stackable contender
 * alone, and the chain of every stackable contender in rank order, each on the amount the
 * previous ones left. The outcome whose leader has the highest priority wins (the manager's
 * explicit override, even when it gives less), then the one that takes the most off the line,
 * then the one whose leader has the lowest id. The line never goes below zero.
 */
export const resolveAppliedRules = (
  line: LinePricing,
  candidates: readonly CandidateRule[],
): AppliedRule[] => {
  const [best] = outcomes(line, rank(line, candidates)).sort(byPreference);
  if (best === undefined) {
    return [];
  }
  return best.appliedRules;
};

/** Contenders by priority, then by what they take off the whole line, then by id. */
const rank = (line: LinePricing, candidates: readonly CandidateRule[]): Contender[] => {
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

const outcomes = (line: LinePricing, contenders: readonly Contender[]): Outcome[] => {
  const alone = contenders
    .filter(({ rule }) => !rule.stackable)
    .map(({ rule, discountCents }) => ({
      leader: rule,
      appliedRules: [toAppliedRule(rule, discountCents)],
      discountCents,
    }));
  const stackable = contenders.filter(({ rule }) => rule.stackable).map(({ rule }) => rule);
  const [leader] = stackable;
  if (leader === undefined) {
    return alone;
  }
  return [...alone, chain(line, leader, stackable)];
};

/** Each rule on what is left; one that finds nothing left to take off is not applied. */
const chain = (
  line: LinePricing,
  leader: CandidateRule,
  rules: readonly CandidateRule[],
): Outcome => {
  let amountLeftCents = line.unitPriceCents * line.quantity;
  const appliedRules: AppliedRule[] = [];
  for (const rule of rules) {
    const discountCents = discountAmount(rule.discount, line, amountLeftCents);
    if (discountCents > 0) {
      appliedRules.push(toAppliedRule(rule, discountCents));
      amountLeftCents -= discountCents;
    }
  }
  const discountCents = line.unitPriceCents * line.quantity - amountLeftCents;
  return { leader, appliedRules, discountCents };
};

const byPreference = (left: Outcome, right: Outcome): number =>
  right.leader.priority - left.leader.priority ||
  right.discountCents - left.discountCents ||
  left.leader.id - right.leader.id;

const toAppliedRule = (rule: CandidateRule, discountCents: number): AppliedRule => ({
  id: rule.id,
  name: rule.name,
  kind: rule.discount.kind,
  discountCents,
});
