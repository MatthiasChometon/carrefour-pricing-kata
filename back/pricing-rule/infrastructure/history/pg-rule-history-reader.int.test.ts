import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertCategory, insertProduct } from '../../../catalog/testing/public.ts';
import { createTestPool } from '../../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../../testing/clear-test-data.ts';
import type { RuleHistoryQuery } from '../../domain/history/rule-history-query.type.ts';
import type { PricingRuleDefinitionInput } from '../../domain/rule/definition/pricing-rule-definition-input.type.ts';
import { PricingRule } from '../../domain/rule/pricing-rule.ts';
import { TEST_NOW } from '../../testing/test-clock.ts';
import { PgPricingRuleRepository } from '../pg-pricing-rule-repository.ts';
import { PgRuleHistoryReader } from './pg-rule-history-reader.ts';

const MANAGER = '42';

describe('PgRuleHistoryReader', () => {
  let pool: Pool;
  let repository: PgPricingRuleRepository;
  let reader: PgRuleHistoryReader;
  let productId: number;

  /** A draft written through the repository, so that the audit trail names its actor. */
  const added = async (overrides: Partial<PricingRuleDefinitionInput> = {}): Promise<PricingRule> =>
    repository.add(
      PricingRule.create(
        await repository.nextId(),
        {
          name: 'Coffee -10 %',
          description: undefined,
          discount: { kind: 'percentage', percentageOff: 10 },
          target: { productId, categoryId: undefined },
          segmentCode: undefined,
          validFrom: new Date('2026-09-30T22:00:00Z'),
          validUntil: new Date('2026-10-31T23:00:00Z'),
          priority: 10,
          stackable: false,
          windows: [],
          ...overrides,
        },
        TEST_NOW,
      ),
      MANAGER,
    );

  /** The rule as stored at its next version. */
  const saved = async (rule: PricingRule): Promise<PricingRule> => {
    const stored = await repository.save(rule, MANAGER);
    if (stored === undefined) {
      throw new Error(`The rule ${String(rule.id)} changed in between.`);
    }
    return stored;
  };

  const activated = async (rule: PricingRule): Promise<PricingRule> => {
    rule.activate(rule.version, TEST_NOW);
    return saved(rule);
  };

  const query = (ruleId: number, overrides: Partial<RuleHistoryQuery> = {}): RuleHistoryQuery => ({
    ruleId,
    page: 1,
    pageSize: 20,
    ...overrides,
  });

  beforeAll(() => {
    pool = createTestPool();
    repository = new PgPricingRuleRepository(pool);
    reader = new PgRuleHistoryReader(pool);
  });

  beforeEach(async () => {
    await clearTestData(pool);
    productId = await insertProduct(pool, await insertCategory(pool));
  });

  afterAll(async () => {
    await pool.end();
  });

  it('reads the rule and its time windows, newest first, by who wrote them', async () => {
    // Arrange
    const rule = await added({ windows: [{ isoWeekday: 5, startsAt: '17:00', endsAt: '19:00' }] });
    await activated(rule);

    // Act
    const history = await reader.read(query(rule.id));

    // Assert
    expect(history?.total).toBe(3);
    expect(history?.items.map(({ actor, action, subject }) => [actor, action, subject])).toEqual([
      [MANAGER, 'updated', 'rule'],
      [MANAGER, 'created', 'time_window'],
      [MANAGER, 'created', 'rule'],
    ]);
    expect(history?.items[0]?.changes).toEqual([{ field: 'status', from: 'draft', to: 'active' }]);
    expect(history?.items[1]?.changes).toEqual([
      { field: 'isoWeekday', from: null, to: 5 },
      { field: 'startsAt', from: null, to: '17:00' },
      { field: 'endsAt', from: null, to: '19:00' },
    ]);
  });

  it('pages the history like the rule list, the total counting every page', async () => {
    // Arrange
    const rule = await added();
    const active = await activated(rule);
    active.archive(active.version, TEST_NOW);
    await saved(active);

    // Act
    const [second, beyond] = await Promise.all([
      reader.read(query(rule.id, { page: 2, pageSize: 1 })),
      reader.read(query(rule.id, { page: 4, pageSize: 1 })),
    ]);

    // Assert
    expect(second).toMatchObject({ page: 2, pageSize: 1, total: 3 });
    expect(second?.items[0]?.changes).toEqual([{ field: 'status', from: 'draft', to: 'active' }]);
    expect(beyond).toEqual({ items: [], page: 4, pageSize: 1, total: 3 });
  });

  it('keeps the history of a deleted draft, its deletion last', async () => {
    // Arrange
    const rule = await added();
    await repository.delete(rule, MANAGER);

    // Act
    const history = await reader.read(query(rule.id));

    // Assert
    expect(history?.items.map(({ action }) => action)).toEqual(['deleted', 'created']);
  });

  it('finds no history for a rule that never existed', async () => {
    // Act & Assert
    expect(await reader.read(query(999_999))).toBeUndefined();
  });

  it('reads a page in a single query', async () => {
    // Arrange
    const rule = await added();
    const sentQueries = vi.spyOn(pool, 'query');

    // Act
    await reader.read(query(rule.id));

    // Assert
    expect(sentQueries).toHaveBeenCalledTimes(1);
    sentQueries.mockRestore();
  });
});
