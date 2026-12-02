import type { PricingRuleDefinition } from './pricing-rule-definition.type.ts';
import type { PricingRuleStatus } from '../status/pricing-rule-status.ts';

/** The aggregate: a definition, its time windows included, plus its lifecycle and version. */
export type PricingRule = PricingRuleDefinition & {
  id: number;
  status: PricingRuleStatus;
  /** Optimistic locking: incremented by every change. */
  version: number;
  createdAt: Date;
  updatedAt: Date;
};
