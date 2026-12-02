import { DomainError } from '../../../shared/domain/domain-error.ts';
import type { PricingRuleStatus } from './pricing-rule-status.ts';

export class InvalidStatusTransitionError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'invalid_status_transition';

  constructor(id: number, from: PricingRuleStatus, to: PricingRuleStatus) {
    super(`The pricing rule ${id} cannot go from ${from} to ${to}.`);
  }
}
