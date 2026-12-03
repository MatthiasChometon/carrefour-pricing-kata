import { describe, expect, it } from 'vitest';
import {
  buildCandidate,
  buildQuotableProduct,
  buyXGetY,
  fixedAmount,
  percentage,
} from '../testing/candidate.builder.ts';
import { InMemoryCandidateRuleFinder } from '../testing/in-memory-candidate-rule-finder.ts';
import { QUOTE_NOW, quoteClock } from '../testing/test-clock.ts';
import { Money } from './money/money.ts';
import { BasketPricer } from './pricing/basket-pricer.ts';
import { RuleConflictResolver } from './pricing/rule-conflict-resolver.ts';
import { QuoteBasket } from './quote-basket.use-case.ts';
import { UnknownProductsError } from './request/unknown-products.error.ts';
import { UnknownSegmentError } from './request/unknown-segment.error.ts';

const COFFEE = buildQuotableProduct({
  id: 10,
  label: 'Coffee',
  unitPrice: Money.ofCents(450),
  candidates: [buildCandidate({ id: 1, name: 'Coffee -10 %', discount: percentage(1000) })],
});
const WATER = buildQuotableProduct({
  id: 20,
  label: 'Water',
  unitPrice: Money.ofCents(60),
  candidates: [buildCandidate({ id: 2, name: 'Water 2+1', discount: buyXGetY(2, 1) })],
});
const BREAD = buildQuotableProduct({
  id: 30,
  label: 'Bread',
  unitPrice: Money.ofCents(120),
  candidates: [buildCandidate({ id: 3, name: 'Bread -0.20 €', discount: fixedAmount(20) })],
});
const SALT = buildQuotableProduct({ id: 40, label: 'Salt', unitPrice: Money.ofCents(99) });

const SEGMENTS = ['standard', 'loyalty'];

const finderOf = (products = [COFFEE, WATER, BREAD, SALT]): InMemoryCandidateRuleFinder =>
  new InMemoryCandidateRuleFinder({ products, segments: SEGMENTS });

const quoteBasket = (finder = finderOf()): QuoteBasket =>
  new QuoteBasket(finder, new BasketPricer(new RuleConflictResolver()), quoteClock);

const cents = (value: number): Money => Money.ofCents(value);

describe('QuoteBasket', () => {
  it('prices every line with its rules and sums the basket', async () => {
    const quote = quoteBasket();

    const priced = await quote.execute({
      lines: [
        { productId: 10, quantity: 2 },
        { productId: 20, quantity: 3 },
        { productId: 30, quantity: 1 },
        { productId: 40, quantity: 1 },
      ],
    });

    expect(priced.lines).toEqual([
      {
        productId: 10,
        label: 'Coffee',
        quantity: 2,
        unitPrice: cents(450),
        baseTotal: cents(900),
        discount: cents(90),
        total: cents(810),
        appliedRules: [{ id: 1, name: 'Coffee -10 %', kind: 'percentage', discount: cents(90) }],
      },
      expect.objectContaining({
        productId: 20,
        baseTotal: cents(180),
        discount: cents(60),
        total: cents(120),
      }),
      expect.objectContaining({
        productId: 30,
        baseTotal: cents(120),
        discount: cents(20),
        total: cents(100),
      }),
      expect.objectContaining({
        productId: 40,
        discount: cents(0),
        total: cents(99),
        appliedRules: [],
      }),
    ]);
    expect(priced).toMatchObject({
      baseTotal: cents(1299),
      discount: cents(170),
      total: cents(1129),
    });
  });

  it('keeps the lines in the order they were asked', async () => {
    const quote = quoteBasket();

    const priced = await quote.execute({
      lines: [
        { productId: 20, quantity: 1 },
        { productId: 10, quantity: 1 },
      ],
    });

    expect(priced.lines.map((line) => line.productId)).toEqual([20, 10]);
  });

  it('counts the units of a buy X get Y rule per line, never across two products', async () => {
    // A category rule is a candidate of each product of the category, priced on each line alone.
    const drinksTwoPlusOne = buildCandidate({
      id: 5,
      name: 'Drinks 2+1',
      discount: buyXGetY(2, 1),
    });
    const juice = buildQuotableProduct({
      id: 50,
      label: 'Juice',
      unitPrice: cents(200),
      candidates: [drinksTwoPlusOne],
    });
    const soda = buildQuotableProduct({
      id: 60,
      label: 'Soda',
      unitPrice: cents(150),
      candidates: [drinksTwoPlusOne],
    });
    const quote = quoteBasket(finderOf([juice, soda]));

    const priced = await quote.execute({
      lines: [
        { productId: 50, quantity: 2 },
        { productId: 60, quantity: 1 },
      ],
    });

    expect(priced.lines.map((line) => line.appliedRules)).toEqual([[], []]);
    expect(priced).toMatchObject({ discount: cents(0), total: cents(550) });
  });

  it('defaults to the standard segment and to the clock, in one read', async () => {
    const finder = finderOf([COFFEE]);

    const priced = await quoteBasket(finder).execute({ lines: [{ productId: 10, quantity: 1 }] });

    expect(finder.queries).toEqual([{ productIds: [10], segmentCode: 'standard', at: QUOTE_NOW }]);
    expect(priced).toMatchObject({ segmentCode: 'standard', at: QUOTE_NOW });
  });

  it('prices for the segment and at the instant it is given', async () => {
    const finder = finderOf([COFFEE]);
    const at = new Date('2026-11-20T17:30:00Z');

    const priced = await quoteBasket(finder).execute({
      lines: [{ productId: 10, quantity: 1 }],
      segmentCode: 'loyalty',
      at,
    });

    expect(finder.queries).toEqual([{ productIds: [10], segmentCode: 'loyalty', at }]);
    expect(priced).toMatchObject({ segmentCode: 'loyalty', at });
  });

  it('refuses an unknown segment', async () => {
    const quote = quoteBasket();

    const attempt = quote.execute({ lines: [{ productId: 10, quantity: 1 }], segmentCode: 'vip' });

    await expect(attempt).rejects.toThrow(UnknownSegmentError);
  });

  it('refuses a basket with unknown products, listing all of them', async () => {
    const quote = quoteBasket();

    const attempt = quote.execute({
      lines: [
        { productId: 98, quantity: 1 },
        { productId: 10, quantity: 1 },
        { productId: 99, quantity: 1 },
      ],
    });

    await expect(attempt).rejects.toThrow(UnknownProductsError);
    await expect(attempt).rejects.toMatchObject({
      productIds: [98, 99],
      message: 'No product has the id 98, 99.',
    });
  });
});
