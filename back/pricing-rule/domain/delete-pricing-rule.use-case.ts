import { PricingRuleNotDeletableError } from './pricing-rule-not-deletable.error.ts';
import { PricingRuleNotFoundError } from './pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from './pricing-rule-repository.ts';

/** Only an unused draft is deleted; anything else must be archived (ADR 0012). */
export class DeletePricingRule {
  constructor(private readonly rules: PricingRuleRepository) {}

  async execute(id: number, actor: string): Promise<void> {
    if (await this.rules.deleteUnusedDraft(id, actor)) {
      return;
    }
    if ((await this.rules.findById(id)) === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    throw new PricingRuleNotDeletableError(id);
  }
}
