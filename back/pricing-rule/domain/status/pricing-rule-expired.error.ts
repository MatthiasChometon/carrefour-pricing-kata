import { DomainError } from '../../../shared/domain/domain-error.ts';
import type { ValidityPeriod } from '../scope/validity-period.ts';

/** A rule whose validity already ended would never apply: it cannot be activated. */
export class PricingRuleExpiredError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'pricing_rule_expired';

  /** `validity` has an end, already past (`ValidityPeriod.hasEndedAt`). */
  constructor(id: number, validity: ValidityPeriod) {
    const end = validity.validUntil?.toISOString() ?? 'an earlier date';
    super(
      `The pricing rule ${String(id)} ended on ${end}: set a later end of validity before ` +
        'activating it.',
    );
  }
}
