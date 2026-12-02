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
import { QuoteBasket } from './quote-basket.use-case.ts';
import { UnknownProductsError } from './unknown-products.error.ts';
import { UnknownSegmentError } from '../../shared/domain/unknown-segment.error.ts';

const COFFEE = buildQuotableProduct({
  id: 10,
  label: 'Coffee',
  unitPriceCents: 450,
  candidates: [buildCandidate({ id: 1, name: 'Coffee -10 %', discount: percentage(1000) })],
});
const WATER = buildQuotableProduct({
  id: 20,
  label: 'Water',
  unitPriceCents: 60,
  candidates: [buildCandidate({ id: 2, name: 'Water 2+1', discount: buyXGetY(2, 1) })],
});
const BREAD = buildQuotableProduct({
  id: 30,
  label: 'Bread',
  unitPriceCents: 120,
  candidates: [buildCandidate({ id: 3, name: 'Bread -0.20 €', discount: fixedAmount(20) })],
});
const SALT = buildQuotableProduct({ id: 40, label: 'Salt', unitPriceCents: 99 });

const quoteBasket = (
  finder = new InMemoryCandidateRuleFinder([COFFEE, WATER, BREAD, SALT]),
): QuoteBasket => new QuoteBasket(finder, quoteClock);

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
        unitPriceCents: 450,
        baseTotalCents: 900,
        discountCents: 90,
        totalCents: 810,
        appliedRules: [{ id: 1, name: 'Coffee -10 %', kind: 'percentage', discountCents: 90 }],
      },
      expect.objectContaining({
        productId: 20,
        baseTotalCents: 180,
        discountCents: 60,
        totalCents: 120,
      }),
      expect.objectContaining({
        productId: 30,
        baseTotalCents: 120,
        discountCents: 20,
        totalCents: 100,
      }),
      expect.objectContaining({
        productId: 40,
        discountCents: 0,
        totalCents: 99,
        appliedRules: [],
      }),
    ]);
    expect(priced).toMatchObject({ baseTotalCents: 1299, discountCents: 170, totalCents: 1129 });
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

  it('defaults to the standard segment and to the clock, in one read', async () => {
    const finder = new InMemoryCandidateRuleFinder([COFFEE]);

    const priced = await quoteBasket(finder).execute({ lines: [{ productId: 10, quantity: 1 }] });

    expect(finder.queries).toEqual([{ productIds: [10], segmentCode: 'standard', at: QUOTE_NOW }]);
    expect(priced).toMatchObject({ segmentCode: 'standard', at: QUOTE_NOW });
  });

  it('prices for the segment and at the instant it is given', async () => {
    const finder = new InMemoryCandidateRuleFinder([COFFEE]);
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
