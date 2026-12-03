import { percentageOfCents } from '../../../pricing-rule/domain/public.ts';

/**
 * An amount of euros in integer cents, never negative: every figure of a quote. Immutable; the
 * operations that could leave the domain of money (a negative result) refuse instead.
 */
export class Money {
  static readonly ZERO = new Money(0);

  private constructor(readonly cents: number) {}

  static ofCents(cents: number): Money {
    if (!Number.isSafeInteger(cents) || cents < 0) {
      throw new RangeError(`Money is a non-negative whole number of cents, not ${String(cents)}.`);
    }
    return new Money(cents);
  }

  plus(other: Money): Money {
    return Money.ofCents(this.cents + other.cents);
  }

  /** Throws when `other` is larger: a discount never takes more than what is left. */
  minus(other: Money): Money {
    return Money.ofCents(this.cents - other.cents);
  }

  times(quantity: number): Money {
    return Money.ofCents(this.cents * quantity);
  }

  /** `basisPoints` / 10 000 of this amount, rounded half up (the rounding of ADR 0013). */
  percentage(basisPoints: number): Money {
    return Money.ofCents(percentageOfCents(this.cents, basisPoints));
  }

  /** The smaller of the two amounts. */
  atMost(cap: Money): Money {
    return this.cents <= cap.cents ? this : cap;
  }

  isPositive(): boolean {
    return this.cents > 0;
  }

  compareTo(other: Money): number {
    return this.cents - other.cents;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  static sum(amounts: readonly Money[]): Money {
    return amounts.reduce((total, amount) => total.plus(amount), Money.ZERO);
  }
}
