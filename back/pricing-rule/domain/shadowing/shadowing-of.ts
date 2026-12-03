import { coversEverywhere } from './covering/covers-everywhere.ts';
import { rulesMeet } from './meeting/rules-meet.ts';
import { leavesNothingTo } from './ranking/leaves-nothing-to.ts';
import type { RuleReach } from './scene/rule-reach.type.ts';
import type { RuleShadowing, ShadowingRule } from './rule-shadowing.type.ts';

const NOT_SHADOWED: RuleShadowing = { fullyShadowed: false, shadowedBy: [] };

/**
 * The active rules that can, each on its own, keep `subject` off a line, read off the conflict
 * resolution of `POST /quotes` (ADR 0013) without the amounts of a basket (ADR 0028):
 * - the outcome led by the highest priority wins, so a rule of lower priority never beats it;
 * - a non-stackable subject is beaten by any contender of higher priority (alone, or leading the
 *   chain of the stackable ones), and may be by one of the same priority (amount, then id);
 * - a stackable subject is in the chain, beaten by a non-stackable rule that outranks the chain,
 *   or by a stackable rule when the shared `resolveLine` does not apply the subject next to it on
 *   the witness line (`leavesNothingTo`).
 * Single rivals only: several stackable rules that leave the subject nothing only together (two
 * fixed amounts) are not listed. One witness line only: a stackable rival that leaves the subject
 * nothing only on a larger line (a buy 1 get 1 next to a 5 % at 0.09 €) is not listed either. Only rules that meet the subject (same product, segment and
 * instant, from `now` on) count. An archived subject, or one whose validity has ended, applies to
 * nothing: nothing shadows it.
 */
export const shadowingOf = (
  subject: RuleReach,
  candidates: readonly RuleReach[],
  now: Date,
): RuleShadowing => {
  if (subject.rule.status === 'archived' || subject.rule.validity.hasEndedAt(now)) {
    return NOT_SHADOWED;
  }
  const met = candidates.filter(
    (candidate) =>
      candidate.rule.id !== subject.rule.id &&
      candidate.rule.status === 'active' &&
      rulesMeet(subject, candidate, now),
  );
  const shadowedBy = met
    .filter((candidate) => canKeepOff(subject, candidate))
    .map((candidate) =>
      toShadowingRule(subject, candidate, beatsEverywhere(subject, candidate, met, now)),
    )
    .sort((left, right) => right.priority - left.priority || left.id - right.id);
  return { fullyShadowed: shadowedBy.some(({ everywhere }) => everywhere), shadowedBy };
};

/** On at least one line they share, some basket and instant. */
const canKeepOff = (subject: RuleReach, candidate: RuleReach): boolean => {
  if (candidate.rule.priority.value < subject.rule.priority.value) {
    return false;
  }
  if (!subject.rule.stackable || !candidate.rule.stackable) {
    return true;
  }
  const sharedCheapest = cheapestShared(subject, candidate);
  return (
    sharedCheapest !== undefined && leavesNothingTo(subject.rule, candidate.rule, sharedCheapest)
  );
};

/**
 * On every line the subject can apply to. Needs a strictly higher priority (a tie depends on the
 * amounts) and a candidate that covers the subject everywhere and is a contender on every line:
 * - non-stackable subject: the candidate takes something off every line;
 * - stackable subject, non-stackable candidate: the same, and no stackable rule met could lead
 *   the chain at its priority or above;
 * - stackable subject, stackable candidate: the candidate takes the whole of every line.
 */
const beatsEverywhere = (
  subject: RuleReach,
  candidate: RuleReach,
  met: readonly RuleReach[],
  now: Date,
): boolean => {
  const priority = candidate.rule.priority.value;
  if (priority <= subject.rule.priority.value || !coversEverywhere(candidate, subject, now)) {
    return false;
  }
  if (subject.rule.stackable && candidate.rule.stackable) {
    return candidate.rule.discount.takesAllOfEveryLine();
  }
  return (
    contendsEverywhere(candidate, subject.cheapestPriceCents) &&
    (!subject.rule.stackable ||
      !met.some(
        (other) =>
          other !== candidate && other.rule.stackable && other.rule.priority.value >= priority,
      ))
  );
};

/**
 * Takes something off one unit of the subject's cheapest product, so off every line it can apply
 * to: what a discount takes never shrinks as the price or the quantity grows.
 */
const contendsEverywhere = (
  candidate: RuleReach,
  cheapestPriceCents: number | undefined,
): boolean =>
  cheapestPriceCents !== undefined &&
  candidate.rule.discount.takenFrom(cheapestPriceCents, 1, cheapestPriceCents) > 0;

/** Their shared products are those of the narrower target, so its cheapest is the higher. */
const cheapestShared = (left: RuleReach, right: RuleReach): number | undefined =>
  left.cheapestPriceCents === undefined || right.cheapestPriceCents === undefined
    ? undefined
    : Math.max(left.cheapestPriceCents, right.cheapestPriceCents);

const toShadowingRule = (
  subject: RuleReach,
  { rule }: RuleReach,
  everywhere: boolean,
): ShadowingRule => ({
  id: rule.id,
  name: rule.name,
  priority: rule.priority.value,
  stackable: rule.stackable,
  reason: rule.priority.value > subject.rule.priority.value ? 'higher_priority' : 'same_priority',
  everywhere,
});
