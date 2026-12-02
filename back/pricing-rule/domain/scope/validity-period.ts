import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';

/**
 * Value object: the half-open period `[validFrom, validUntil)`; no end means open-ended.
 * Immutable: it keeps epoch milliseconds and hands out a new `Date` on every read, so no caller
 * can change it through a shared `Date`.
 */
export class ValidityPeriod {
  private constructor(
    private readonly fromMs: number,
    private readonly untilMs: number | undefined,
  ) {}

  static of(validFrom: Date, validUntil: Date | undefined): ValidityPeriod {
    if (validUntil !== undefined && validUntil.getTime() <= validFrom.getTime()) {
      throw new InvalidPricingRuleError('period_reversed');
    }
    return ValidityPeriod.restore(validFrom, validUntil);
  }

  /** From storage, trusted: the table constraint holds the same rule. */
  static restore(validFrom: Date, validUntil: Date | undefined): ValidityPeriod {
    return new ValidityPeriod(validFrom.getTime(), validUntil?.getTime());
  }

  get validFrom(): Date {
    return new Date(this.fromMs);
  }

  get validUntil(): Date | undefined {
    return this.untilMs === undefined ? undefined : new Date(this.untilMs);
  }

  /** The period is over at `instant`: the rule can no longer apply to anything. */
  hasEndedAt(instant: Date): boolean {
    return this.untilMs !== undefined && this.untilMs <= instant.getTime();
  }

  /** Same start instant. */
  startsLike(other: ValidityPeriod): boolean {
    return other.fromMs === this.fromMs;
  }

  /** Same end instant, or both open-ended. */
  endsLike(other: ValidityPeriod): boolean {
    return other.untilMs === this.untilMs;
  }

  equals(other: ValidityPeriod): boolean {
    return this.startsLike(other) && this.endsLike(other);
  }
}
