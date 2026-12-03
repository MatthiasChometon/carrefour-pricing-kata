import { resolveLine } from '../../../pricing-rule/domain/public.ts';
import type { CandidateRule } from '../candidates/candidate-rule.type.ts';
import type { BasketLine } from '../discount/basket-line.ts';
import { Money } from '../money/money.ts';
import type { AppliedRule } from './applied-rule.type.ts';

/**
 * Conflict resolution for one line (ADR 0013), a stateless domain service. The ranking itself
 * (contenders, outcomes, the stackable chain, the preference) is the one `pricing-rule`
 * publishes, which its shadowing warning reads too (ADR 0028); this class gives it the amounts of
 * a basket line and names the rules it applies.
 */
export class RuleConflictResolver {
  resolve(line: BasketLine, candidates: readonly CandidateRule[]): AppliedRule[] {
    return resolveLine(
      line.baseTotal.cents,
      candidates,
      (rule, amountLeftCents) =>
        rule.discount.takenFrom(line, Money.ofCents(amountLeftCents)).cents,
    ).map(({ rule, amountOffCents }) => toAppliedRule(rule, Money.ofCents(amountOffCents)));
  }
}

const toAppliedRule = (rule: CandidateRule, discount: Money): AppliedRule => ({
  id: rule.id,
  name: rule.name,
  kind: rule.discount.kind,
  discount,
});
