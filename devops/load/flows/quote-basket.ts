import { post } from '../lib/api-client.ts';
import { expectStatus } from '../lib/expect-status.ts';
import { distinctProductIds, integerBetween, pick, SEGMENTS } from '../lib/random.ts';

/** The basket of docs/architecture.md, section 10: 50 lines, the upper bound of a real one. */
const LARGE_BASKET_LINES = 50;

type BasketLine = { readonly productId: number; readonly quantity: number };

const basket = (lineCount: number): BasketLine[] =>
  distinctProductIds(lineCount).map((productId) => ({
    productId,
    quantity: integerBetween(1, 4),
  }));

/**
 * The basket simulator: mostly typical baskets (1 to 12 lines) and, one time in ten, a 50-line
 * one, in a random customer segment.
 */
export const quoteBasket = (token: string): void => {
  const large = Math.random() < 0.1;
  const response = post(
    '/quotes',
    {
      lines: basket(large ? LARGE_BASKET_LINES : integerBetween(1, 12)),
      segmentCode: pick(SEGMENTS),
    },
    { name: large ? 'quote_large' : 'quote', kind: 'read', token },
  );
  expectStatus(response, 200, 'quote');
};
