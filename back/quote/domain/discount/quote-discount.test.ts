import { describe, expect, it } from 'vitest';
import { buyXGetY, fixedAmount, percentage } from '../../testing/candidate.builder.ts';
import { Money } from '../money/money.ts';
import { BasketLine } from './basket-line.ts';
import { BuyXGetYQuoteDiscount } from './buy-x-get-y-quote-discount.ts';
import { FixedAmountQuoteDiscount } from './fixed-amount-quote-discount.ts';
import { PercentageQuoteDiscount } from './percentage-quote-discount.ts';
import type { QuoteDiscount } from './quote-discount.ts';

const line = (unitPriceCents: number, quantity: number): BasketLine =>
  BasketLine.of(Money.ofCents(unitPriceCents), quantity);

/** What `discount` takes off `basketLine` with `amountLeftCents` still to pay, in cents. */
const discountAmount = (
  discount: QuoteDiscount,
  basketLine: BasketLine,
  amountLeftCents: number,
): number => discount.takenFrom(basketLine, Money.ofCents(amountLeftCents)).cents;

describe('QuoteDiscount.takenFrom', () => {
  describe('percentage, on the amount left, rounded half up to the cent', () => {
    it.each([
      { case: '10 % of 2.50 €', basisPoints: 1000, amount: 250, expected: 25 },
      { case: '33.33 % of 1.00 € (33.33 → 33)', basisPoints: 3333, amount: 100, expected: 33 },
      { case: '33.33 % of 2.00 € (66.66 → 67)', basisPoints: 3333, amount: 200, expected: 67 },
      { case: '50 % of 1 cent (0.5 → 1, half up)', basisPoints: 5000, amount: 1, expected: 1 },
      { case: '49.99 % of 1 cent (0.4999 → 0)', basisPoints: 4999, amount: 1, expected: 0 },
      { case: '15 % of 0.10 € (1.5 → 2)', basisPoints: 1500, amount: 10, expected: 2 },
      { case: '100 % of 9.99 €', basisPoints: 10_000, amount: 999, expected: 999 },
      { case: '0.01 % of 0.50 € (0.005 → 0)', basisPoints: 1, amount: 50, expected: 0 },
    ])('$case = $expected cents', ({ basisPoints, amount, expected }) => {
      const taken = discountAmount(percentage(basisPoints), line(amount, 1), amount);

      expect(taken).toBe(expected);
    });

    it('applies to the amount left, not to the base total', () => {
      const taken = discountAmount(percentage(1000), line(250, 4), 600);

      expect(taken).toBe(60);
    });

    it('stays exact on amounts whose product with the basis points passes 2^53', () => {
      // 2,703,000,005,003 × 3333 = 9,009,099,016,674,999 > 2^53: as a Number it rounds to
      // ...675,000 and the half-up result would be one cent too much (900,909,901,668).
      const amount = 2_703_000_005_003;

      const taken = discountAmount(percentage(3333), line(amount, 1), amount);

      expect(taken).toBe(900_909_901_667);
    });
  });

  describe('fixed amount, per unit', () => {
    it.each([
      {
        case: '0.30 € off 3 units',
        amountOff: 30,
        unit: 250,
        quantity: 3,
        left: 750,
        expected: 90,
      },
      {
        case: '3.00 € off a 2.50 € unit',
        amountOff: 300,
        unit: 250,
        quantity: 1,
        left: 250,
        expected: 250,
      },
      {
        case: '0.30 € off 3 units, 0.50 € left',
        amountOff: 30,
        unit: 250,
        quantity: 3,
        left: 50,
        expected: 50,
      },
      {
        case: '0.01 € off a 1 cent unit',
        amountOff: 1,
        unit: 1,
        quantity: 1,
        left: 1,
        expected: 1,
      },
    ])(
      '$case = $expected cents (capped at what is left)',
      ({ amountOff, unit, quantity, left, expected }) => {
        const taken = discountAmount(fixedAmount(amountOff), line(unit, quantity), left);

        expect(taken).toBe(expected);
      },
    );
  });

  describe('buy X get Y, free units at the unit price', () => {
    it.each([
      { case: 'buy 2 get 1, 2 units', buy: 2, get: 1, quantity: 2, expected: 0 },
      { case: 'buy 2 get 1, 3 units', buy: 2, get: 1, quantity: 3, expected: 250 },
      { case: 'buy 2 get 1, 5 units', buy: 2, get: 1, quantity: 5, expected: 250 },
      { case: 'buy 2 get 1, 6 units', buy: 2, get: 1, quantity: 6, expected: 500 },
      { case: 'buy 1 get 1, 7 units', buy: 1, get: 1, quantity: 7, expected: 750 },
      { case: 'buy 3 get 2, 10 units', buy: 3, get: 2, quantity: 10, expected: 1000 },
    ])('$case = $expected cents', ({ buy, get, quantity, expected }) => {
      const taken = discountAmount(buyXGetY(buy, get), line(250, quantity), 250 * quantity);

      expect(taken).toBe(expected);
    });

    it('is capped at what is left once other rules took their share', () => {
      const taken = discountAmount(buyXGetY(1, 1), line(250, 2), 100);

      expect(taken).toBe(100);
    });
  });
});

describe('the factories of a quote', () => {
  it.each([
    { case: 'a percentage of 0 basis points', build: () => PercentageQuoteDiscount.of(0) },
    { case: 'a percentage above 100 %', build: () => PercentageQuoteDiscount.of(10_001) },
    { case: 'a fractional basis point', build: () => PercentageQuoteDiscount.of(12.5) },
    { case: 'a fixed amount of 0', build: () => FixedAmountQuoteDiscount.of(Money.ZERO) },
    { case: 'a buy quantity of 0', build: () => BuyXGetYQuoteDiscount.of(0, 1) },
    { case: 'a fractional get quantity', build: () => BuyXGetYQuoteDiscount.of(2, 0.5) },
    { case: 'a basket line of 0 units', build: () => BasketLine.of(Money.ofCents(250), 0) },
  ])('refuse $case', ({ build }) => {
    expect(build).toThrow(RangeError);
  });
});
