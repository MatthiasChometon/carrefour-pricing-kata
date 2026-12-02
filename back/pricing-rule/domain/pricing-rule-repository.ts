import type { PricingRulePage } from './listing/pricing-rule-page.type.ts';
import type { PricingRuleQuery } from './listing/pricing-rule-query.type.ts';
import type { PricingRule } from './rule/pricing-rule.ts';

/**
 * Stores the `PricingRule` aggregate, time windows included: it rebuilds it on read
 * (`reconstitute`) and writes what it decided (`toSnapshot`). Every write records `actor` (the
 * user id) for the audit trail.
 *
 * The aggregate decides; the writes still guard themselves (version, an archived rule is never
 * rewritten, a used rule is never deleted) inside the statement, as the last line of defence
 * against a concurrent request that changed the rule after it was read.
 */
export abstract class PricingRuleRepository {
  /** A fresh identity, so that a new rule and its events know their id before it is stored. */
  abstract nextId(): Promise<number>;

  abstract findById(id: number): Promise<PricingRule | undefined>;

  abstract list(query: PricingRuleQuery): Promise<PricingRulePage>;

  /** Stores a new rule; returns it as stored (timestamps set by the store). */
  abstract add(rule: PricingRule, actor: string): Promise<PricingRule>;

  /**
   * Writes the rule and increments its version, provided the stored rule is still at
   * `rule.version` and not archived. `undefined` when that guard fails or the rule is gone.
   */
  abstract save(rule: PricingRule, actor: string): Promise<PricingRule | undefined>;

  /**
   * Deletes the rule if it is still at `rule.version`, still a draft, and no sale line refers to
   * it; tells whether it did.
   */
  abstract delete(rule: PricingRule, actor: string): Promise<boolean>;
}
