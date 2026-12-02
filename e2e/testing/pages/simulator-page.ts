import type { Locator, Page } from '@playwright/test';
import { definitionOf } from './definition-of.ts';

/** The basket simulator in English (/en/simulator). */
export type SimulatorPage = {
  heading: Locator;
  basket: Locator;
  segment: Locator;
  instant: Locator;
  priceButton: Locator;
  result: Locator;
  goto: () => Promise<void>;
  addProduct: (query: string, label: string) => Promise<void>;
  quantityOf: (label: string) => Locator;
  /** A total of the whole basket: "Before discounts", "Discount" or "To pay". */
  basketTotal: (term: string) => Promise<Locator>;
};

export const simulatorPage = (page: Page): SimulatorPage => {
  const basket = page.getByRole('group', { name: 'Basket' });
  const result = page.getByRole('region', { name: 'Price of the basket' });
  return {
    heading: page.getByRole('heading', { name: 'Basket simulator', level: 1 }),
    basket,
    segment: page.getByRole('combobox', { name: 'Customer segment' }),
    instant: page.getByRole('textbox', { name: 'Instant (Paris time)' }),
    priceButton: page.getByRole('button', { name: 'Price the basket' }),
    result,
    goto: async () => {
      await page.goto('/en/simulator');
    },
    addProduct: async (query, label) => {
      await basket.getByRole('searchbox', { name: 'Search a product' }).fill(query);
      await basket.getByRole('button', { name: `Choose ${label}` }).click();
    },
    quantityOf: (label) =>
      basket
        .getByRole('listitem')
        .filter({ hasText: label })
        .getByRole('textbox', { name: 'Quantity' }),
    // The basket's totals come first, before each line's own.
    basketTotal: (term) => definitionOf(result, term),
  };
};
