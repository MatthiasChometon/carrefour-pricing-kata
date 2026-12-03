import type { RankedRule } from './ranked-rule.type.ts';
import type { AmountTaken, RuleTaking } from './rule-taking.type.ts';

type Contender<R extends RankedRule> = { rule: R; amountOffCents: number };

/** One way to price the line: a non-stackable rule alone, or the chain of the stackable ones. */
type Outcome<R extends RankedRule> = {
  leader: R;
  applied: RuleTaking<R>[];
  amountOffCents: number;
};

/**
 * Conflict resolution for one line (ADR 0013), the one ranking of the code base: `quote` prices
 * with it, the shadowing warning of `pricing-rule` (ADR 0028) reads it. Candidates that take
 * nothing off the line (a buy 2 get 1 on 2 units) are not contenders. The outcomes compared are
 * each non-stackable contender alone, and the chain of every stackable contender in rank order,
 * each on the amount the previous ones left. The outcome whose leader has the highest priority
 * wins (the manager's explicit override, even when it gives less), then the one that takes the
 * most off the line, then the one whose leader has the lowest id. The line never goes below zero.
 */
export const resolveLine = <R extends RankedRule>(
  baseTotalCents: number,
  candidates: readonly R[],
  amountTaken: AmountTaken<R>,
): RuleTaking<R>[] => {
  const contenders = rank(baseTotalCents, candidates, amountTaken);
  const [best] = outcomes(baseTotalCents, contenders, amountTaken).sort(byPreference);
  return best?.applied ?? [];
};

/** Contenders by priority, then by what they take off the whole line, then by id. */
const rank = <R extends RankedRule>(
  baseTotalCents: number,
  candidates: readonly R[],
  amountTaken: AmountTaken<R>,
): Contender<R>[] =>
  candidates
    .map((rule) => ({ rule, amountOffCents: amountTaken(rule, baseTotalCents) }))
    .filter(({ amountOffCents }) => amountOffCents > 0)
    .sort(
      (left, right) =>
        right.rule.priority - left.rule.priority ||
        right.amountOffCents - left.amountOffCents ||
        left.rule.id - right.rule.id,
    );

const outcomes = <R extends RankedRule>(
  baseTotalCents: number,
  contenders: readonly Contender<R>[],
  amountTaken: AmountTaken<R>,
): Outcome<R>[] => {
  const alone = contenders
    .filter(({ rule }) => !rule.stackable)
    .map((contender) => ({
      leader: contender.rule,
      applied: [contender],
      amountOffCents: contender.amountOffCents,
    }));
  const stackable = contenders.filter(({ rule }) => rule.stackable).map(({ rule }) => rule);
  const [leader] = stackable;
  if (leader === undefined) {
    return alone;
  }
  return [...alone, chain(baseTotalCents, leader, stackable, amountTaken)];
};

/** Each rule on what is left; one that finds nothing left to take off is not applied. */
const chain = <R extends RankedRule>(
  baseTotalCents: number,
  leader: R,
  rules: readonly R[],
  amountTaken: AmountTaken<R>,
): Outcome<R> => {
  let amountLeftCents = baseTotalCents;
  const applied: RuleTaking<R>[] = [];
  for (const rule of rules) {
    const amountOffCents = amountTaken(rule, amountLeftCents);
    if (amountOffCents > 0) {
      applied.push({ rule, amountOffCents });
      amountLeftCents -= amountOffCents;
    }
  }
  return { leader, applied, amountOffCents: baseTotalCents - amountLeftCents };
};

const byPreference = <R extends RankedRule>(left: Outcome<R>, right: Outcome<R>): number =>
  right.leader.priority - left.leader.priority ||
  right.amountOffCents - left.amountOffCents ||
  left.leader.id - right.leader.id;
