import type { CandidateRule } from '../candidates/candidate-rule.type.ts';
import type { BasketLine } from '../discount/basket-line.ts';
import type { Money } from '../money/money.ts';
import type { AppliedRule } from './applied-rule.type.ts';

type Contender = { rule: CandidateRule; discount: Money };

/** One way to price the line: a non-stackable rule alone, or the chain of the stackable ones. */
type Outcome = { leader: CandidateRule; appliedRules: AppliedRule[]; discount: Money };

/**
 * Conflict resolution for one line (ADR 0013), a stateless domain service. Candidates that take
 * nothing off this line (a buy 2 get 1 on 2 units) are not contenders. The outcomes compared are
 * each non-stackable contender alone, and the chain of every stackable contender in rank order,
 * each on the amount the previous ones left. The outcome whose leader has the highest priority
 * wins (the manager's explicit override, even when it gives less), then the one that takes the
 * most off the line, then the one whose leader has the lowest id. The line never goes below zero.
 */
export class RuleConflictResolver {
  resolve(line: BasketLine, candidates: readonly CandidateRule[]): AppliedRule[] {
    const [best] = outcomes(line, rank(line, candidates)).sort(byPreference);
    return best?.appliedRules ?? [];
  }
}

/** Contenders by priority, then by what they take off the whole line, then by id. */
const rank = (line: BasketLine, candidates: readonly CandidateRule[]): Contender[] =>
  candidates
    .map((rule) => ({ rule, discount: rule.discount.takenFrom(line, line.baseTotal) }))
    .filter(({ discount }) => discount.isPositive())
    .sort(
      (left, right) =>
        right.rule.priority - left.rule.priority ||
        right.discount.compareTo(left.discount) ||
        left.rule.id - right.rule.id,
    );

const outcomes = (line: BasketLine, contenders: readonly Contender[]): Outcome[] => {
  const alone = contenders
    .filter(({ rule }) => !rule.stackable)
    .map(({ rule, discount }) => ({
      leader: rule,
      appliedRules: [toAppliedRule(rule, discount)],
      discount,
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
  line: BasketLine,
  leader: CandidateRule,
  rules: readonly CandidateRule[],
): Outcome => {
  let amountLeft = line.baseTotal;
  const appliedRules: AppliedRule[] = [];
  for (const rule of rules) {
    const discount = rule.discount.takenFrom(line, amountLeft);
    if (discount.isPositive()) {
      appliedRules.push(toAppliedRule(rule, discount));
      amountLeft = amountLeft.minus(discount);
    }
  }
  return { leader, appliedRules, discount: line.baseTotal.minus(amountLeft) };
};

const byPreference = (left: Outcome, right: Outcome): number =>
  right.leader.priority - left.leader.priority ||
  right.discount.compareTo(left.discount) ||
  left.leader.id - right.leader.id;

const toAppliedRule = (rule: CandidateRule, discount: Money): AppliedRule => ({
  id: rule.id,
  name: rule.name,
  kind: rule.discount.kind,
  discount,
});
