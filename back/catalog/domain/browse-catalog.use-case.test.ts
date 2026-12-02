import { describe, expect, it } from 'vitest';
import { InMemoryCatalogReader } from '../testing/in-memory-catalog-reader.ts';
import { BrowseCatalog } from './browse-catalog.use-case.ts';

const COFFEE = { id: 1, ean: '3000000000015', label: 'Coffee', categoryId: 1, basePriceCents: 450 };

describe('BrowseCatalog', () => {
  it('searches with the trimmed text', async () => {
    const reader = new InMemoryCatalogReader([COFFEE]);
    const catalog = new BrowseCatalog(reader);

    const products = await catalog.searchProducts({ text: '  cof ', limit: 20 });

    expect(products).toEqual([COFFEE]);
    expect(reader.searches).toEqual([{ text: 'cof', limit: 20 }]);
  });

  it.each([[''], ['   ']])(
    'drops a blank text %j instead of matching everything by it',
    async (text) => {
      const reader = new InMemoryCatalogReader([COFFEE]);

      await new BrowseCatalog(reader).searchProducts({ text, ids: [1], limit: 5 });

      expect(reader.searches).toEqual([{ ids: [1], limit: 5 }]);
    },
  );

  it('lists the categories and the customer segments', async () => {
    const category = { id: 3, code: 'drinks', label: 'Drinks' };
    const segment = { code: 'loyalty', label: 'Loyalty card holder' };
    const catalog = new BrowseCatalog(new InMemoryCatalogReader([], [category], [segment]));

    const [categories, segments] = await Promise.all([
      catalog.categories(),
      catalog.customerSegments(),
    ]);

    expect(categories).toEqual([category]);
    expect(segments).toEqual([segment]);
  });
});
