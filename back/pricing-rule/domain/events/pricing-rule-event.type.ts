import type { DomainEvent } from '../../../shared/domain/events/domain-event.type.ts';
import type { PricingRuleKind } from '../discount/pricing-rule-kind.ts';
import type { PricingRuleChange } from '../editing/pricing-rule-change.type.ts';

type About<T extends string> = DomainEvent & { readonly type: T; readonly ruleId: number };

export type PricingRuleCreated = About<'PricingRuleCreated'> & { readonly kind: PricingRuleKind };

/**
 * `changedFields` lists what differs from the stored rule; a patch that changes nothing records
 * no event.
 */
export type PricingRuleUpdated = About<'PricingRuleUpdated'> & {
  readonly changedFields: readonly PricingRuleChange[];
};

export type PricingRuleActivated = About<'PricingRuleActivated'>;

export type PricingRuleArchived = About<'PricingRuleArchived'>;

export type PricingRuleDeleted = About<'PricingRuleDeleted'>;

/** What a pricing rule records while it changes; published once the change is committed. */
export type PricingRuleEvent =
  | PricingRuleCreated
  | PricingRuleUpdated
  | PricingRuleActivated
  | PricingRuleArchived
  | PricingRuleDeleted;
