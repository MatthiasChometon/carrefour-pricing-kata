import { InvalidStatusTransitionError } from './invalid-status-transition.error.ts';
import { allowedSourcesOf, type TargetStatus } from './pricing-rule-lifecycle.ts';
import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';
import type { PricingRule } from './pricing-rule.type.ts';

/** Activates or archives a rule; the allowed source statuses are enforced by the write itself. */
export class ChangePricingRuleStatus {
  constructor(private readonly rules: PricingRuleRepository) {}

  async execute(id: number, to: TargetStatus, actor: string): Promise<PricingRule> {
    const changed = await this.rules.changeStatus(id, to, allowedSourcesOf(to), actor);
    if (changed !== undefined) {
      return changed;
    }
    const current = await this.rules.findById(id);
    if (current === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    throw new InvalidStatusTransitionError(id, current.status, to);
  }
}
