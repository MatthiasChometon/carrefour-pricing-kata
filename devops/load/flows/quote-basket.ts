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

const quote = (token: string, large: boolean): void => {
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

/** A typical basket: 1 to 12 lines, in a random customer segment. */
export const quoteTypicalBasket = (token: string): void => {
  quote(token, false);
};

/** The largest basket: 50 lines, in a random customer segment. */
export const quoteLargeBasket = (token: string): void => {
  quote(token, true);
};

/** The basket simulator: mostly typical baskets and, one time in ten, a 50-line one. */
export const quoteBasket = (token: string): void => {
  quote(token, Math.random() < 0.1);
};
