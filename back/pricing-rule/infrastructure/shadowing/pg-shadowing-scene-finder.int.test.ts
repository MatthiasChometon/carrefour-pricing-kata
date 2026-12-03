import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertCategory, insertProduct, validEan } from '../../../catalog/testing/public.ts';
import { createTestPool } from '../../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../../testing/clear-test-data.ts';
import type { ShadowingScene } from '../../domain/shadowing/scene/shadowing-scene.type.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../../testing/pricing-rule-row.builder.ts';
import { PgShadowingSceneFinder } from './pg-shadowing-scene-finder.ts';

/** Inside the validity of the rules the builder makes (2026-09-01 to 2026-12-01). */
const NOW = new Date('2026-10-15T10:00:00Z');

describe('PgShadowingSceneFinder', () => {
  let pool: Pool;
  let finder: PgShadowingSceneFinder;
  let categoryId: number;
  let productId: number;

  const rule = (overrides: Partial<PricingRuleRow> = {}): Promise<number> =>
    insertPricingRule(pool, buildPricingRule(productId, { status: 'active', ...overrides }));

  const sceneOf = async (ruleId: number): Promise<ShadowingScene> => {
    const scene = await finder.find(ruleId, NOW);
    if (scene === undefined) {
      throw new Error(`No scene for the rule ${String(ruleId)}.`);
    }
    return scene;
  };

  const candidateIds = async (ruleId: number): Promise<number[]> =>
    (await sceneOf(ruleId)).candidates.map((candidate) => candidate.rule.id);

  beforeAll(() => {
    pool = createTestPool();
    finder = new PgShadowingSceneFinder(pool);
  });

  beforeEach(async () => {
    await clearTestData(pool);
    categoryId = await insertCategory(pool);
    productId = await insertProduct(pool, categoryId, { basePriceCents: 450 });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('keeps the active rules on the category of the rule or on one of its products', async () => {
    // Arrange
    const otherProduct = await insertProduct(pool, categoryId, { ean: validEan(2) });
    const otherCategory = await insertCategory(pool, 'bakery');
    const productElsewhere = await insertProduct(pool, otherCategory, { ean: validEan(3) });
    const subject = await rule({ status: 'draft' });
    const onProduct = await rule();
    const onSibling = await rule({ product_id: otherProduct });
    const onCategory = await rule({ product_id: null, category_id: categoryId });
    await rule({ product_id: null, category_id: otherCategory });
    await rule({ product_id: productElsewhere });

    // Act & Assert
    expect(await candidateIds(subject)).toEqual([onProduct, onSibling, onCategory]);
  });

  it('leaves out the drafts, the archived rules and the rules whose validity has ended', async () => {
    // Arrange
    const subject = await rule();
    await rule({ status: 'draft' });
    await rule({ status: 'archived' });
    await rule({ valid_from: '2026-09-01T00:00:00Z', valid_until: '2026-10-15T10:00:00Z' });
    const stillValid = await rule({ valid_until: '2026-10-15T10:00:01Z' });
    const openEnded = await rule({ valid_until: null });

    // Act & Assert
    expect(await candidateIds(subject)).toEqual([stillValid, openEnded]);
  });

  it('reads the subject whatever its status, with the category and cheapest price it reaches', async () => {
    // Arrange
    await insertProduct(pool, categoryId, { ean: validEan(2), basePriceCents: 120 });
    const emptyCategory = await insertCategory(pool, 'bakery');
    const archived = await rule({ status: 'archived' });
    const onCategory = await rule({ product_id: null, category_id: categoryId });
    const onEmptyCategory = await rule({ product_id: null, category_id: emptyCategory });

    // Act
    const [onProduct, wholeCategory, nothing] = await Promise.all(
      [archived, onCategory, onEmptyCategory].map(sceneOf),
    );

    // Assert
    expect(onProduct?.subject).toMatchObject({ categoryId, cheapestPriceCents: 450 });
    expect(onProduct?.subject.rule.status).toBe('archived');
    expect(wholeCategory?.subject).toMatchObject({ categoryId, cheapestPriceCents: 120 });
    expect(nothing?.subject).toMatchObject({
      categoryId: emptyCategory,
      cheapestPriceCents: undefined,
    });
  });

  it('finds no scene for an unknown rule', async () => {
    // Act & Assert
    expect(await finder.find(999_999, NOW)).toBeUndefined();
  });

  it('reads a rule and 20 rivals in a single query', async () => {
    // Arrange
    const subject = await rule({ product_id: null, category_id: categoryId });
    for (let sequence = 2; sequence <= 21; sequence++) {
      await rule({
        product_id: await insertProduct(pool, categoryId, { ean: validEan(sequence) }),
      });
    }
    const sentQueries = vi.spyOn(pool, 'query');

    // Act
    const scene = await sceneOf(subject);

    // Assert
    expect(sentQueries).toHaveBeenCalledTimes(1);
    expect(scene.candidates).toHaveLength(20);
    sentQueries.mockRestore();
  });
});
