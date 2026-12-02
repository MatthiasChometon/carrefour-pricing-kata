import type { Clock } from '../../../shared/domain/clock.type.ts';
import { ArchivedRuleImmutableError } from '../status/archived-rule-immutable.error.ts';
import { PricingRuleNotFoundError } from '../pricing-rule-not-found.error.ts';
import type { PricingRulePatch } from './pricing-rule-patch.type.ts';
import type { PricingRuleRepository } from '../pricing-rule-repository.ts';
import { patchPricingRule } from '../rule/pricing-rule.ts';
import type { PricingRule } from '../rule/pricing-rule.type.ts';
import { StaleVersionError } from './stale-version.error.ts';

/**
 * Optimistic concurrency: the patch is checked against the rule as read, then written only if
 * nobody changed it in between (the repository guards on the version inside the UPDATE).
 */
export class UpdatePricingRule {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly clock: Clock,
  ) {}

  async execute(id: number, patch: PricingRulePatch, actor: string): Promise<PricingRule> {
    const current = await this.rules.findById(id);
    if (current === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    const definition = patchPricingRule(current, patch, this.clock());
    const updated = await this.rules.update(id, patch.version, definition, actor);
    return updated ?? (await this.failureOfConcurrentUpdate(id, patch.version));
  }

  /** The rule changed between the read and the write: says how, from its latest state. */
  private async failureOfConcurrentUpdate(id: number, expectedVersion: number): Promise<never> {
    const latest = await this.rules.findById(id);
    if (latest === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    if (latest.status === 'archived') {
      throw new ArchivedRuleImmutableError(id);
    }
    throw new StaleVersionError(id, expectedVersion);
  }
}
