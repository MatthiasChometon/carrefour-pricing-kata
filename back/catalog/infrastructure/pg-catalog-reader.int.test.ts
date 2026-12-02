import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { insertCategory, insertProduct, validEan } from '../testing/catalog.builder.ts';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../testing/clear-test-data.ts';
import type { ProductSearch } from '../domain/product-search.type.ts';
import { PgCatalogReader } from './pg-catalog-reader.ts';

describe('PgCatalogReader', () => {
  let pool: Pool;
  let reader: PgCatalogReader;
  let drinks: number;
  let coffee: number;
  let water: number;
  let percentWater: number;

  beforeAll(() => {
    pool = createTestPool();
    reader = new PgCatalogReader(pool);
  });

  beforeEach(async () => {
    await clearTestData(pool);
    drinks = await insertCategory(pool, 'drinks');
    coffee = await insertProduct(pool, drinks, {
      ean: validEan(1),
      label: 'Ground Coffee 250 g',
      basePriceCents: 450,
    });
    water = await insertProduct(pool, drinks, { ean: validEan(2), label: 'Still water 1.5 L' });
    percentWater = await insertProduct(pool, drinks, {
      ean: validEan(3),
      label: 'Water 100% pure',
    });
  });

  afterAll(async () => {
    await pool.end();
  });

  const labelsOf = async (search: ProductSearch): Promise<string[]> =>
    (await reader.searchProducts(search)).map((product) => product.label);

  it('returns products in domain shape, ids as numbers', async () => {
    const [product] = await reader.searchProducts({ ids: [coffee], limit: 20 });

    expect(product).toEqual({
      id: coffee,
      ean: validEan(1),
      label: 'Ground Coffee 250 g',
      categoryId: drinks,
      basePriceCents: 450,
    });
  });

  it('matches a part of the label whatever its case, ordered by label', async () => {
    expect(await labelsOf({ text: 'WATER', limit: 20 })).toEqual([
      'Still water 1.5 L',
      'Water 100% pure',
    ]);
  });

  it('matches the start of the EAN, not its middle', async () => {
    expect(await labelsOf({ text: validEan(2), limit: 20 })).toEqual(['Still water 1.5 L']);
    expect(await labelsOf({ text: validEan(2).slice(3), limit: 20 })).toEqual([]);
  });

  it('takes a typed % literally', async () => {
    expect(await labelsOf({ text: '100%', limit: 20 })).toEqual(['Water 100% pure']);
    expect(await labelsOf({ text: '%', limit: 20 })).toEqual(['Water 100% pure']);
  });

  it('keeps only the given ids and honours the limit', async () => {
    expect(await labelsOf({ ids: [water, percentWater], limit: 20 })).toEqual([
      'Still water 1.5 L',
      'Water 100% pure',
    ]);
    expect(await labelsOf({ limit: 2 })).toEqual(['Ground Coffee 250 g', 'Still water 1.5 L']);
  });

  it('lists the categories and the seeded customer segments', async () => {
    expect(await reader.categories()).toEqual([
      { id: drinks, code: 'drinks', label: 'Category drinks' },
    ]);
    expect((await reader.customerSegments()).map((segment) => segment.code)).toEqual([
      'loyalty',
      'pass',
      'standard',
    ]);
  });
});
