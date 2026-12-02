import type { Money } from '../money/money.ts';
import type { BasketLine } from './basket-line.ts';
import type { QuoteDiscountKind } from './quote-discount-kind.ts';

/**
 * What a candidate rule takes off a line. Each kind computes its own amount (polymorphism, no
 * switch); the cap is the same for every kind: never more than the amount still to pay (ADR 0013).
 */
export abstract class QuoteDiscount {
  abstract readonly kind: QuoteDiscountKind;

  /** What this discount takes off `line` when `amountLeft` is still to pay. */
  takenFrom(line: BasketLine, amountLeft: Money): Money {
    return this.uncappedAmount(line, amountLeft).atMost(amountLeft);
  }

  protected abstract uncappedAmount(line: BasketLine, amountLeft: Money): Money;
}
