import { DomainError } from '../../../shared/domain/domain-error.ts';
import type { PricingRuleChange } from './pricing-rule-change.type.ts';

/** An active rule only lets its name, description, priority and end of validity change. */
export class PricingRuleFrozenError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'pricing_rule_frozen';

  constructor(id: number, frozen: readonly PricingRuleChange[]) {
    super(
      `The pricing rule ${id} is active, so ${frozen.join(', ')} can no longer change: only its ` +
        'name, description, priority and end of validity can. Archive it and create a new rule ' +
        'instead.',
    );
  }
}
