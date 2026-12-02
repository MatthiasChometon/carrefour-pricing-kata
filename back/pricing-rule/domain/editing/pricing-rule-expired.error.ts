import { DomainError } from '../../../shared/domain/domain-error.ts';

/** A rule whose validity already ended would never apply: it cannot be activated. */
export class PricingRuleExpiredError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'pricing_rule_expired';

  constructor(id: number, validUntil: Date) {
    super(
      `The pricing rule ${id} ended on ${validUntil.toISOString()}: set a later end of validity ` +
        'before activating it.',
    );
  }
}
