import type { PricingRuleDefinition } from './pricing-rule-definition.type.ts';
import type { TargetStatus } from './pricing-rule-lifecycle.ts';
import type { PricingRulePage } from './pricing-rule-page.type.ts';
import type { PricingRuleQuery } from './pricing-rule-query.type.ts';
import type { PricingRuleStatus } from './pricing-rule-status.ts';
import type { PricingRule } from './pricing-rule.type.ts';

/**
 * Stores the rule aggregate, time windows included. Every write records `actor` (the user id)
 * for the audit trail, and every guarded write is atomic: the guard is part of the write itself,
 * so two concurrent requests cannot both pass it.
 */
export abstract class PricingRuleRepository {
  /** Stores a new draft at version 1. */
  abstract create(definition: PricingRuleDefinition, actor: string): Promise<PricingRule>;

  abstract findById(id: number): Promise<PricingRule | undefined>;

  abstract list(query: PricingRuleQuery): Promise<PricingRulePage>;

  /**
   * Replaces the definition and increments the version, provided the rule is still at
   * `expectedVersion` and not archived. `undefined` when the guard fails or the rule is missing.
   */
  abstract update(
    id: number,
    expectedVersion: number,
    definition: PricingRuleDefinition,
    actor: string,
  ): Promise<PricingRule | undefined>;

  /**
   * Moves the rule to `to` and increments the version, provided its status is one of `from`.
   * `undefined` when the guard fails or the rule is missing.
   */
  abstract changeStatus(
    id: number,
    to: TargetStatus,
    from: readonly PricingRuleStatus[],
    actor: string,
  ): Promise<PricingRule | undefined>;

  /** Deletes the rule if it is a draft no sale line refers to; tells whether it did. */
  abstract deleteUnusedDraft(id: number, actor: string): Promise<boolean>;
}
