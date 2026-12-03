import { InvalidPricingRuleError } from '../rule/violations/invalid-pricing-rule.error.ts';
import { Discount } from './discount.ts';
import type { PercentageDiscountValue } from './discount-value.type.ts';

const MAX_PERCENTAGE = 100;
const HUNDREDTHS = 100;
/** A quote takes a percentage in basis points of the cents, rounded half up (ADR 0013). */
const HALF_A_CENT_IN_BASIS_POINTS = 5_000;
/** Far below the gap between two hundredths, far above the binary noise of `0.29 * 100`. */
const FLOAT_TOLERANCE = 1e-9;

/** A percentage of the price, in ]0, 100] with at most two decimals. */
export class PercentageDiscount extends Discount {
  readonly kind = 'percentage';

  private constructor(readonly percentageOff: number) {
    super();
  }

  static of(percentageOff: number): PercentageDiscount {
    if (!Number.isFinite(percentageOff) || percentageOff <= 0 || percentageOff > MAX_PERCENTAGE) {
      throw new InvalidPricingRuleError('percentage_out_of_range');
    }
    const hundredths = percentageOff * HUNDREDTHS;
    if (Math.abs(hundredths - Math.round(hundredths)) > FLOAT_TOLERANCE) {
      throw new InvalidPricingRuleError('percentage_too_precise');
    }
    return new PercentageDiscount(percentageOff);
  }

  /** From storage, trusted: the table constraints hold the same rules. */
  static restore(percentageOff: number): PercentageDiscount {
    return new PercentageDiscount(percentageOff);
  }

  toValue(): PercentageDiscountValue {
    return { kind: this.kind, percentageOff: this.percentageOff };
  }

  equals(other: Discount): boolean {
    return other instanceof PercentageDiscount && other.percentageOff === this.percentageOff;
  }

  /** One unit of the cheapest product is the smallest line: its share must round to a cent. */
  takesSomethingOffEveryLine(cheapestUnitPriceCents: number): boolean {
    const basisPoints = Math.round(this.percentageOff * HUNDREDTHS);
    return cheapestUnitPriceCents * basisPoints >= HALF_A_CENT_IN_BASIS_POINTS;
  }

  canTakeAllOf(): boolean {
    return this.takesAllOfEveryLine();
  }

  takesAllOfEveryLine(): boolean {
    return this.percentageOff === MAX_PERCENTAGE;
  }
}
