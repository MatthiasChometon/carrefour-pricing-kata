import type { Clock } from '../../../shared/domain/clock.type.ts';
import { allowedSourcesOf, type TargetStatus } from './pricing-rule-lifecycle.ts';
import { PricingRuleNotFoundError } from '../pricing-rule-not-found.error.ts';
import type { PricingRuleRepository } from '../pricing-rule-repository.ts';
import { assertTransition } from './pricing-rule-transition.ts';
import type { PricingRule } from '../rule/pricing-rule.type.ts';
import { StaleVersionError } from '../editing/stale-version.error.ts';

/**
 * Activates or archives a rule, with the same optimistic concurrency as a patch: checked against
 * the rule as read, then written only if its version and status did not change in between.
 */
export class ChangePricingRuleStatus {
  constructor(
    private readonly rules: PricingRuleRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    id: number,
    to: TargetStatus,
    expectedVersion: number,
    actor: string,
  ): Promise<PricingRule> {
    const current = await this.rules.findById(id);
    if (current === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    assertTransition(current, to, expectedVersion, this.clock());
    const changed = await this.rules.changeStatus(
      { id, expectedVersion, to, from: allowedSourcesOf(to) },
      actor,
    );
    return changed ?? (await this.failureOfConcurrentChange(id, expectedVersion));
  }

  /** The rule changed between the read and the write (any change bumps its version). */
  private async failureOfConcurrentChange(id: number, expectedVersion: number): Promise<never> {
    if ((await this.rules.findById(id)) === undefined) {
      throw new PricingRuleNotFoundError(id);
    }
    throw new StaleVersionError(id, expectedVersion);
  }
}
