import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  insertCategory,
  insertProduct,
  validEan,
} from '../../shared/infrastructure/testing/catalog.builder.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../../shared/infrastructure/testing/pricing-rule.builder.ts';
import { clearTestData, createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import type { EffectivenessQuery } from '../domain/effectiveness-query.type.ts';
import type { RuleEffectiveness } from '../domain/rule-effectiveness.type.ts';
import { insertSaleWithLines } from '../testing/sales.builder.ts';
import { PgRuleReportReader } from './pg-rule-report-reader.ts';

/** November 2026 in Paris, half-open: 2026-11-01T00:00+01:00 to 2026-12-01T00:00+01:00. */
const NOVEMBER = { from: new Date('2026-10-31T23:00:00Z'), to: new Date('2026-11-30T23:00:00Z') };
/** October 2026 in Paris: 31 calendar days, one of them 25 hours long. */
const OCTOBER = { from: new Date('2026-09-30T23:00:00Z'), to: new Date('2026-10-31T23:00:00Z') };

const COFFEE_CENTS = 450;
const TEA_CENTS = 300;

describe('PgRuleReportReader', () => {
  let pool: Pool;
  let reader: PgRuleReportReader;
  let drinks: number;
  let coffee: number;
  let tea: number;

  /** Valid from 2026-09-01T00:00Z to 2026-12-01T00:00Z unless overridden. */
  const rule = (overrides: Partial<PricingRuleRow> = {}): Promise<number> =>
    insertPricingRule(pool, buildPricingRule(coffee, { status: 'active', ...overrides }));

  const coffeeLine = (
    applied: { ruleId: number; discountCents: number }[],
    quantity = 1,
  ): { productId: number; quantity: number; unitPriceCents: number; applied: typeof applied } => ({
    productId: coffee,
    quantity,
    unitPriceCents: COFFEE_CENTS,
    applied,
  });

  const query = (overrides: Partial<EffectivenessQuery> = {}): EffectivenessQuery => ({
    period: NOVEMBER,
    sort: 'revenue',
    order: 'desc',
    page: 1,
    pageSize: 20,
    ...overrides,
  });

  const byId = async (
    overrides: Partial<EffectivenessQuery> = {},
  ): Promise<Map<number, RuleEffectiveness>> =>
    new Map((await reader.effectiveness(query(overrides))).items.map((row) => [row.ruleId, row]));

  const idsOf = async (overrides: Partial<EffectivenessQuery>): Promise<number[]> =>
    (await reader.effectiveness(query(overrides))).items.map((row) => row.ruleId);

  beforeAll(() => {
    pool = createTestPool();
    reader = new PgRuleReportReader(pool);
  });

  beforeEach(async () => {
    await clearTestData(pool);
    drinks = await insertCategory(pool);
    coffee = await insertProduct(pool, drinks, { ean: validEan(1), basePriceCents: COFFEE_CENTS });
    tea = await insertProduct(pool, drinks, { ean: validEan(2), basePriceCents: TEA_CENTS });
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('effectiveness and uplift over a period', () => {
    let tenPercent: number;
    let loyaltyThirty: number;
    let unusedOnDrinks: number;
    let january: number;

    beforeEach(async () => {
      tenPercent = await rule({ name: 'Coffee -10 %', stackable: true });
      loyaltyThirty = await rule({
        name: 'Coffee -0.30 € loyalty',
        kind: 'fixed_amount',
        percentage_off: null,
        amount_off_cents: 30,
        segment_code: 'loyalty',
        stackable: true,
      });
      unusedOnDrinks = await rule({
        name: 'Drinks -5 %',
        percentage_off: 5,
        product_id: null,
        category_id: drinks,
      });
      january = await rule({
        name: 'January only',
        valid_from: '2026-01-01T00:00:00Z',
        valid_until: '2026-02-01T00:00:00Z',
      });
      // Last second of 31 October in Paris: outside November.
      await insertSaleWithLines(pool, '2026-10-31T22:59:59Z', [
        coffeeLine([{ ruleId: tenPercent, discountCents: 45 }]),
      ]);
      // First instant of November in Paris: inside, with no discount.
      await insertSaleWithLines(pool, '2026-10-31T23:00:00Z', [
        { productId: tea, unitPriceCents: TEA_CENTS },
      ]);
      // 2 coffees at 10 % (810) and a tea (300): a receipt of 1110.
      await insertSaleWithLines(pool, '2026-11-10T10:00:00Z', [
        coffeeLine([{ ruleId: tenPercent, discountCents: 90 }], 2),
        { productId: tea, unitPriceCents: TEA_CENTS },
      ]);
      // Stacked: 10 % then 0.30 € on one coffee, 375 for a loyalty receipt.
      await insertSaleWithLines(
        pool,
        '2026-11-20T10:00:00Z',
        [
          coffeeLine([
            { ruleId: tenPercent, discountCents: 45 },
            { ruleId: loyaltyThirty, discountCents: 30 },
          ]),
        ],
        'loyalty',
      );
      // First instant of December in Paris: outside November.
      await insertSaleWithLines(pool, '2026-11-30T23:00:00Z', [
        coffeeLine([{ ruleId: tenPercent, discountCents: 45 }]),
      ]);
    });

    it('credits a stacked line to each of its rules, over the half-open period', async () => {
      // Act
      const rules = await byId();

      // Assert
      expect(rules.get(tenPercent)).toEqual({
        ruleId: tenPercent,
        name: 'Coffee -10 %',
        kind: 'percentage',
        status: 'active',
        segmentCode: null,
        lines: 2,
        units: 3,
        revenueCents: 810 + 375,
        discountCents: 90 + 45,
        sales: 2,
        // (1110 + 375) / 2 = 742.5, rounded half up.
        averageBasketCents: 743,
        // The three November receipts.
        eligibleSales: 3,
        usageRate: 0.6667,
      });
      expect(rules.get(loyaltyThirty)).toMatchObject({
        lines: 1,
        units: 1,
        revenueCents: 375,
        discountCents: 30,
        sales: 1,
        averageBasketCents: 375,
        // Only the loyalty receipt was eligible to a loyalty rule.
        eligibleSales: 1,
        usageRate: 1,
      });
    });

    it('lists a rule nobody used with zeros, and leaves out rules not valid in the period', async () => {
      // Act
      const rules = await byId();

      // Assert
      expect(rules.get(unusedOnDrinks)).toMatchObject({
        lines: 0,
        units: 0,
        revenueCents: 0,
        discountCents: 0,
        sales: 0,
        averageBasketCents: null,
        eligibleSales: 3,
        usageRate: 0,
      });
      expect(rules.has(january)).toBe(false);
    });

    it('measures only the receipts of the requested segment', async () => {
      // Act
      const rules = await byId({ segmentCode: 'loyalty' });

      // Assert
      expect(rules.get(tenPercent)).toMatchObject({
        lines: 1,
        revenueCents: 375,
        discountCents: 45,
        sales: 1,
        eligibleSales: 1,
        usageRate: 1,
      });
      expect(rules.get(unusedOnDrinks)).toMatchObject({ eligibleSales: 1, usageRate: 0 });
    });

    it('answers zeros, not an error, for a period without any sale', async () => {
      // Act
      const rules = await byId({
        period: { from: new Date('2026-09-01T00:00:00Z'), to: new Date('2026-09-02T00:00:00Z') },
      });

      // Assert
      expect([...rules.values()].map((row) => row.eligibleSales)).toEqual([0, 0, 0]);
      expect(rules.get(tenPercent)?.usageRate).toBeNull();
    });

    it('sorts on the whitelisted metric, ties by id, null usage last', async () => {
      // Act & Assert
      expect(await idsOf({ sort: 'revenue', order: 'desc' })).toEqual([
        tenPercent,
        loyaltyThirty,
        unusedOnDrinks,
      ]);
      expect(await idsOf({ sort: 'discount', order: 'asc' })).toEqual([
        unusedOnDrinks,
        loyaltyThirty,
        tenPercent,
      ]);
      expect(await idsOf({ sort: 'usage', order: 'desc' })).toEqual([
        loyaltyThirty,
        tenPercent,
        unusedOnDrinks,
      ]);
      expect(await idsOf({ sort: 'units', order: 'asc' })).toEqual([
        unusedOnDrinks,
        loyaltyThirty,
        tenPercent,
      ]);
    });

    it('filters on the kind and pages with the total of all pages', async () => {
      // Act
      const fixed = await reader.effectiveness(query({ kind: 'fixed_amount' }));
      const second = await reader.effectiveness(query({ page: 2, pageSize: 2 }));
      const pastTheEnd = await reader.effectiveness(query({ page: 5, pageSize: 2 }));

      // Assert
      expect(fixed.items.map((row) => row.ruleId)).toEqual([loyaltyThirty]);
      expect(fixed.total).toBe(1);
      expect(second.items.map((row) => row.ruleId)).toEqual([unusedOnDrinks]);
      expect(second.total).toBe(3);
      expect(pastTheEnd).toEqual({ items: [], total: 3 });
    });

    it('sums all time in the view, both ends included', async () => {
      // Act
      const { rows } = await pool.query<{ lines: string; discount_cents: string }>(
        `select lines, discount_cents from pricing_rule_effectiveness_v
         where pricing_rule_id = $1`,
        [tenPercent],
      );

      // Assert
      expect(rows).toEqual([{ lines: '4', discount_cents: String(45 + 90 + 45 + 45) }]);
    });

    it('compares the revenue of the targeted products with the reference period', async () => {
      // Act
      const onCoffee = await reader.uplift(tenPercent, NOVEMBER, OCTOBER);
      const onDrinks = await reader.uplift(unusedOnDrinks, NOVEMBER, OCTOBER);
      const onLoyalCoffee = await reader.uplift(loyaltyThirty, NOVEMBER, OCTOBER);

      // Assert: (1185 - 405) / 405 = 1.925925..., rounded to 4 decimals by SQL.
      expect(onCoffee).toEqual({
        periodRevenueCents: 810 + 375,
        referenceRevenueCents: 405,
        upliftRate: 1.9259,
      });
      // Every line of the category counts, discounted or not.
      expect(onDrinks).toEqual({
        periodRevenueCents: 300 + 810 + 300 + 375,
        referenceRevenueCents: 405,
        upliftRate: 3.4074,
      });
      // Only the receipts of the rule's segment; no reference revenue, no rate.
      expect(onLoyalCoffee).toEqual({
        periodRevenueCents: 375,
        referenceRevenueCents: 0,
        upliftRate: null,
      });
    });

    it('never reports a draft, and still reports an archived rule over its period', async () => {
      // Arrange
      const draft = await rule({ name: 'Black Friday draft', status: 'draft' });
      const archived = await rule({ name: 'Old coffee deal', status: 'archived' });
      await insertSaleWithLines(pool, '2026-11-15T10:00:00Z', [
        coffeeLine([{ ruleId: archived, discountCents: 45 }]),
      ]);

      // Act
      const rules = await byId();
      const ranking = await reader.ranking({ period: NOVEMBER, metric: 'usage', limit: 10 });

      // Assert
      expect(rules.has(draft)).toBe(false);
      expect(rules.get(archived)).toMatchObject({ status: 'archived', lines: 1, sales: 1 });
      expect([...ranking.top, ...ranking.flop].map((row) => row.ruleId)).not.toContain(draft);
    });

    it('counts as eligible only the receipts inside the Paris time windows of a rule', async () => {
      // Arrange: 17:00-19:00 every day, Paris time, end excluded.
      const evening = await rule({ name: 'Coffee happy hour' });
      for (let isoWeekday = 1; isoWeekday <= 7; isoWeekday += 1) {
        await pool.query(
          `insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
           values ($1, $2, '17:00', '19:00')`,
          [evening, isoWeekday],
        );
      }
      await insertSaleWithLines(pool, '2026-11-10T15:59:59Z', [coffeeLine([])]); // 16:59:59
      await insertSaleWithLines(pool, '2026-11-10T16:00:00Z', [
        coffeeLine([{ ruleId: evening, discountCents: 45 }]),
      ]); // 17:00
      await insertSaleWithLines(pool, '2026-11-10T18:00:00Z', [coffeeLine([])]); // 19:00

      // Act
      const rules = await byId();

      // Assert: only the 17:00 receipt was eligible, out of the six of November.
      expect(rules.get(evening)).toMatchObject({ sales: 1, eligibleSales: 1, usageRate: 1 });
      expect(rules.get(tenPercent)?.eligibleSales).toBe(6);
    });

    it('rounds the SQL uplift rate to 4 decimals, null without reference revenue', async () => {
      // Act
      const rateOf = async (ruleId: number): Promise<string | null> => {
        const { rows } = await pool.query<{ uplift_rate: string | null }>(
          'select uplift_rate from rule_uplift($1, $2, $3, $4, $5)',
          [ruleId, NOVEMBER.from, NOVEMBER.to, OCTOBER.from, OCTOBER.to],
        );
        return rows[0]?.uplift_rate ?? null;
      };

      // Assert: (1185 - 405) / 405 = 1.925925...
      expect(await rateOf(tenPercent)).toBe('1.9259');
      expect(await rateOf(loyaltyThirty)).toBeNull();
    });
  });

  describe('daily statistics', () => {
    let tenPercent: number;

    const coffeeAt = (soldAt: string): Promise<number> =>
      insertSaleWithLines(pool, soldAt, [coffeeLine([{ ruleId: tenPercent, discountCents: 45 }])]);

    beforeEach(async () => {
      tenPercent = await rule({ name: 'Coffee -10 %' });
      // Paris left summer time on Sunday 25 October 2026 at 03:00 (01:00 UTC): a 25-hour day.
      await coffeeAt('2026-10-24T21:59:59Z'); // Saturday 24, 23:59:59 (UTC+2)
      await coffeeAt('2026-10-24T22:30:00Z'); // Sunday 25, 00:30 (UTC+2)
      await coffeeAt('2026-10-25T22:30:00Z'); // Sunday 25, 23:30 (UTC+1)
      await coffeeAt('2026-10-25T23:00:00Z'); // Monday 26, 00:00 (UTC+1)
      await reader.refreshDailyStats();
    });

    it('groups by Paris calendar day, across the change of time', async () => {
      // Act
      const { days } = await reader.dailyStats(tenPercent, '2026-10-24', '2026-10-27');

      // Assert
      expect(days).toEqual([
        { day: '2026-10-24', lines: 1, units: 1, revenueCents: 405, discountCents: 45 },
        { day: '2026-10-25', lines: 2, units: 2, revenueCents: 810, discountCents: 90 },
        { day: '2026-10-26', lines: 1, units: 1, revenueCents: 405, discountCents: 45 },
      ]);
    });

    it('fills the days without sale with zeros, `to` excluded', async () => {
      // Act
      const { days } = await reader.dailyStats(tenPercent, '2026-10-26', '2026-10-29');

      // Assert
      expect(days.map(({ day, lines }) => [day, lines])).toEqual([
        ['2026-10-26', 1],
        ['2026-10-27', 0],
        ['2026-10-28', 0],
      ]);
    });

    it('serves the content of the last refresh, with its instant', async () => {
      // Arrange
      const before = await reader.dailyStats(tenPercent, '2026-10-27', '2026-10-28');
      await coffeeAt('2026-10-27T10:00:00Z');

      // Act
      const stale = await reader.dailyStats(tenPercent, '2026-10-27', '2026-10-28');
      const refreshedAt = await reader.refreshDailyStats();
      const fresh = await reader.dailyStats(tenPercent, '2026-10-27', '2026-10-28');

      // Assert
      expect(stale).toEqual(before);
      expect(stale.days[0]?.lines).toBe(0);
      expect(refreshedAt.getTime()).toBeGreaterThan(before.refreshedAt.getTime());
      expect(fresh.refreshedAt).toEqual(refreshedAt);
      expect(fresh.days[0]?.lines).toBe(1);
    });

    it('keeps serving the previous content while a refresh runs', async () => {
      // Arrange
      const before = await reader.dailyStats(tenPercent, '2026-10-27', '2026-10-28');
      await coffeeAt('2026-10-27T10:00:00Z');
      const refreshing = await pool.connect();

      try {
        // Act: the refresh is done but not committed yet.
        await refreshing.query('begin');
        await refreshing.query('select refresh_rule_daily_stats()');
        const during = await reader.dailyStats(tenPercent, '2026-10-27', '2026-10-28');
        await refreshing.query('commit');
        const after = await reader.dailyStats(tenPercent, '2026-10-27', '2026-10-28');

        // Assert: readers were not blocked, and see the new content once committed.
        expect(during).toEqual(before);
        expect(after.days[0]?.lines).toBe(1);
        expect(after.refreshedAt.getTime()).toBeGreaterThan(before.refreshedAt.getTime());
      } finally {
        refreshing.release();
      }
    });
  });
});
