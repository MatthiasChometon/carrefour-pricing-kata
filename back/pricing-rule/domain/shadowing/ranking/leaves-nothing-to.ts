import { resolveLine } from '../../ranking/resolve-line.ts';
import type { RankedRule } from '../../ranking/ranked-rule.type.ts';
import type { PricingRule } from '../../rule/pricing-rule.ts';

type Ranked = RankedRule & { rule: PricingRule };

/**
 * Two stackable rules on the witness line: `subjectQuantity` units at `unitPriceCents`, the
 * cheapest product they share. True when the subject alone takes something off it, but the
 * conflict resolution of `quote` (ADR 0013, the same `resolveLine`) does not apply it next to
 * `candidate`: ranked first, the candidate leaves it nothing, or a share that rounds to 0 cent.
 */
export const leavesNothingTo = (
  subject: PricingRule,
  candidate: PricingRule,
  unitPriceCents: number,
): boolean => {
  const quantity = subject.discount.smallestQuantityTakenFrom();
  const baseTotalCents = unitPriceCents * quantity;
  const amountTaken = ({ rule }: Ranked, amountLeftCents: number): number =>
    rule.discount.takenFrom(unitPriceCents, quantity, amountLeftCents);
  const subjectRanked = ranked(subject);
  if (amountTaken(subjectRanked, baseTotalCents) === 0) {
    return false;
  }
  const applied = resolveLine(baseTotalCents, [subjectRanked, ranked(candidate)], amountTaken);
  return !applied.some(({ rule }) => rule === subjectRanked);
};

const ranked = (rule: PricingRule): Ranked => ({
  id: rule.id,
  priority: rule.priority.value,
  stackable: rule.stackable,
  rule,
});
