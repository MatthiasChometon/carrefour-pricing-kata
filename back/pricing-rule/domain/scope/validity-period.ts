import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';

/** Value object: the half-open period `[validFrom, validUntil)`; no end means open-ended. */
export class ValidityPeriod {
  private constructor(
    readonly validFrom: Date,
    readonly validUntil: Date | undefined,
  ) {}

  static of(validFrom: Date, validUntil: Date | undefined): ValidityPeriod {
    if (validUntil !== undefined && validUntil.getTime() <= validFrom.getTime()) {
      throw new InvalidPricingRuleError('period_reversed');
    }
    return new ValidityPeriod(validFrom, validUntil);
  }

  /** From storage, trusted: the table constraint holds the same rule. */
  static restore(validFrom: Date, validUntil: Date | undefined): ValidityPeriod {
    return new ValidityPeriod(validFrom, validUntil);
  }

  /** The period is over at `instant`: the rule can no longer apply to anything. */
  hasEndedAt(instant: Date): boolean {
    return this.validUntil !== undefined && this.validUntil.getTime() <= instant.getTime();
  }

  equals(other: ValidityPeriod): boolean {
    return (
      this.validFrom.getTime() === other.validFrom.getTime() &&
      this.validUntil?.getTime() === other.validUntil?.getTime()
    );
  }
}
