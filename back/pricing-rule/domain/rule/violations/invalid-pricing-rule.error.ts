import { DomainError } from '../../../../shared/domain/domain-error.ts';
import {
  PRICING_RULE_VIOLATIONS,
  type PricingRuleViolation,
} from './pricing-rule-violation.constants.ts';

/** A well-formed request that breaks a business rule: the code names the rule. */
export class InvalidPricingRuleError extends DomainError {
  readonly kind = 'unprocessable';

  constructor(readonly code: PricingRuleViolation) {
    super(PRICING_RULE_VIOLATIONS[code]);
  }
}
