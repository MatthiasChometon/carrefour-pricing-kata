import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { insertCategory, insertProduct, validEan } from '../../../catalog/testing/public.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../../../pricing-rule/testing/public.ts';
import { createTestPool } from '../../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../../testing/clear-test-data.ts';
import type { EffectivenessQuery } from '../../domain/effectiveness/effectiveness-query.type.ts';
import type { RuleEffectiveness } from '../../domain/effectiveness/rule-effectiveness.type.ts';
import { REFRESHED_AT, REPORT_NOW } from '../../testing/report-clock.ts';
import { insertSaleWithLines } from '../../testing/sales.builder.ts';
import { buildTenPercentCoffees } from '../../testing/ten-percent-coffees.builder.ts';
import { PgDailyStatsRefresher } from '../daily-stats/pg-daily-stats-refresher.ts';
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
  let refresher: PgDailyStatsRefresher;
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
    refresher = new PgDailyStatsRefresher(pool);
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
      // Back-dated sales: reports read the daily view up to its last refresh.
      await refresher.refresh();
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
        // The stacked line (375) split 45:30 with the loyalty rule: 225 here, 150 there.
        attributedRevenueCents: 810 + 225,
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
        attributedRevenueCents: 150,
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
      await refresher.refresh();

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
      await refresher.refresh();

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

  describe('revenue attributed to stacked rules', () => {
    /** A price that leaves odd cents to split. */
    const UNIT_CENTS = 1001;
    let first: number;
    let second: number;
    let third: number;

    beforeEach(async () => {
      first = await rule({ name: 'First', stackable: true });
      second = await rule({ name: 'Second', stackable: true });
      third = await rule({ name: 'Third', stackable: true });
      await insertSaleWithLines(pool, '2026-11-12T10:00:00Z', [
        // 1001 - 15 = 986, split 7:5:3 = 460.13 / 328.67 / 197.2: floors 460 + 328 + 197 = 985,
        // the cent left goes to the largest remainder, the second rule's.
        {
          productId: coffee,
          unitPriceCents: UNIT_CENTS,
          applied: [
            { ruleId: first, discountCents: 7 },
            { ruleId: second, discountCents: 5 },
            { ruleId: third, discountCents: 3 },
          ],
        },
        // 1001 - 2 = 999, split 1:1 = 499.5 each: the tie goes to the lowest rule id.
        {
          productId: coffee,
          unitPriceCents: UNIT_CENTS,
          applied: [
            { ruleId: second, discountCents: 1 },
            { ruleId: first, discountCents: 1 },
          ],
        },
      ]);
      await refresher.refresh();
    });

    it('splits each line exactly in cents, pro rata of the discounts, ties to the lowest id', async () => {
      // Act
      const rules = await byId();

      // Assert
      expect(rules.get(first)).toMatchObject({
        revenueCents: 986 + 999,
        attributedRevenueCents: 460 + 500,
      });
      expect(rules.get(second)).toMatchObject({
        revenueCents: 986 + 999,
        attributedRevenueCents: 329 + 499,
      });
      expect(rules.get(third)).toMatchObject({ revenueCents: 986, attributedRevenueCents: 197 });
    });

    it('adds up to the revenue of the discounted lines, whatever the period cut', async () => {
      // Arrange
      const wholeDays = { from: NOVEMBER.from, to: NOVEMBER.to };
      const midDay = {
        from: new Date('2026-11-12T09:59:59Z'),
        to: new Date('2026-11-12T10:00:01Z'),
      };

      // Act
      const totals = await Promise.all(
        [wholeDays, midDay].map(async (period) => {
          const { items } = await reader.effectiveness(query({ period }));
          return items.reduce((total, row) => total + row.attributedRevenueCents, 0);
        }),
      );

      // Assert
      expect(totals).toEqual([986 + 999, 986 + 999]);
    });

    it('ranks and serves the daily figures on the attributed revenue', async () => {
      // Act
      const ranked = await idsOf({ sort: 'attributedRevenue', order: 'asc' });
      const { days } = await reader.dailyStats(second, '2026-11-12', '2026-11-13');

      // Assert
      expect(ranked).toEqual([third, second, first]);
      expect(days).toEqual([
        {
          day: '2026-11-12',
          lines: 2,
          units: 2,
          revenueCents: 986 + 999,
          attributedRevenueCents: 329 + 499,
          discountCents: 5 + 1,
        },
      ]);
    });
  });

  describe('when rules were really in force', () => {
    it('counts eligible receipts only while the rule ran, and leaves out rules that never ran in the period', async () => {
      // Arrange
      const ranMidMonth = await rule({
        name: 'Ran from the 10th to the 20th',
        status: 'archived',
        activated_at: '2026-11-10T12:00:00Z',
        archived_at: '2026-11-20T12:00:00Z',
      });
      const neverRan = await rule({
        name: 'Archived from draft',
        status: 'archived',
        activated_at: null,
      });
      const stoppedInOctober = await rule({
        name: 'Stopped in October',
        status: 'archived',
        archived_at: '2026-10-15T00:00:00Z',
      });
      for (const soldAt of [
        '2026-11-05T10:00:00Z',
        '2026-11-10T11:59:59Z',
        '2026-11-10T12:00:00Z',
        '2026-11-15T10:00:00Z',
        '2026-11-20T11:59:59Z',
        '2026-11-20T12:00:00Z',
        '2026-11-25T10:00:00Z',
      ]) {
        await insertSaleWithLines(pool, soldAt, [coffeeLine([])]);
      }
      await refresher.refresh();

      // Act
      const rules = await byId();

      // Assert: from 12:00 on the 10th to 11:59:59 on the 20th, the archiving instant excluded.
      expect(rules.get(ranMidMonth)).toMatchObject({ eligibleSales: 3, usageRate: 0 });
      expect(rules.has(neverRan)).toBe(false);
      expect(rules.has(stoppedInOctober)).toBe(false);
    });
  });

  describe('view for whole days, live for the rest', () => {
    let tenPercent: number;
    let loyaltyThirty: number;
    let evening: number;
    let activatedLate: number;
    let archivedEarly: number;
    let permanent: number;

    type Figures = Record<string, string | null>;
    type Compared = { hybrid: Figures[]; live: Figures[] };

    /** Both functions over the same period, rule by rule. */
    const hybridAndLive = async (
      from: string,
      to: string,
      segment: string | null = null,
    ): Promise<Compared> => {
      const read = async (fn: string): Promise<Figures[]> => {
        const { rows } = await pool.query<Figures>(
          `select * from ${fn}($1, $2, $3) order by pricing_rule_id`,
          [from, to, segment],
        );
        return rows;
      };
      return {
        hybrid: await read('rule_effectiveness'),
        live: await read('rule_effectiveness_live'),
      };
    };

    const linesOf = (rows: Figures[] | undefined, ruleId: number): number =>
      Number(rows?.find((row) => row.pricing_rule_id === String(ruleId))?.lines);

    /** Paris wall-clock times sold every day: night, morning, happy hour, late evening. */
    const SOLD_AT_TIMES = ['00:30', '10:00', '17:30', '23:30'];

    const parisInstant = async (day: string, time: string): Promise<string> => {
      const { rows } = await pool.query<{ instant: Date }>(
        `select ($1 || ' ' || $2 || ' Europe/Paris')::timestamptz as instant`,
        [day, time],
      );
      return String(rows[0]?.instant.toISOString());
    };

    /** Four receipts a day, every other one loyalty, the 17:30 one in the happy hour. */
    const sellEveryDay = async (firstDay: string, days: number): Promise<void> => {
      for (let offset = 0; offset < days; offset += 1) {
        const day = new Date(Date.parse(`${firstDay}T12:00:00Z`) + offset * 86_400_000)
          .toISOString()
          .slice(0, 10);
        for (const [index, time] of SOLD_AT_TIMES.entries()) {
          const segment = index % 2 === 0 ? 'standard' : 'loyalty';
          const applied = [{ ruleId: tenPercent, discountCents: 45 }];
          if (segment === 'loyalty') {
            applied.push({ ruleId: loyaltyThirty, discountCents: 30 });
          }
          if (time === '17:30') {
            applied.push({ ruleId: evening, discountCents: 20 });
          }
          await insertSaleWithLines(
            pool,
            await parisInstant(day, time),
            [coffeeLine(applied, 1 + (offset % 3)), { productId: tea, unitPriceCents: TEA_CENTS }],
            segment,
          );
        }
      }
    };

    beforeEach(async () => {
      const allYear = { valid_from: '2026-01-01T00:00:00Z', valid_until: '2027-01-01T00:00:00Z' };
      tenPercent = await rule({ name: 'Coffee -10 %', stackable: true, ...allYear });
      loyaltyThirty = await rule({
        name: 'Coffee loyalty',
        segment_code: 'loyalty',
        stackable: true,
        ...allYear,
      });
      evening = await rule({ name: 'Coffee happy hour', stackable: true, ...allYear });
      for (let isoWeekday = 1; isoWeekday <= 7; isoWeekday += 1) {
        await pool.query(
          `insert into pricing_rule_time_window (pricing_rule_id, iso_weekday, starts_at, ends_at)
           values ($1, $2, '17:00', '19:00')`,
          [evening, isoWeekday],
        );
      }
      activatedLate = await rule({
        name: 'Activated on the 5th at 14:30',
        ...allYear,
        activated_at: '2026-11-05T13:30:00Z',
      });
      archivedEarly = await rule({
        name: 'Archived on the 18th at 10:15',
        status: 'archived',
        ...allYear,
        archived_at: '2026-11-18T09:15:00Z',
      });
      permanent = await rule({
        name: 'Permanent',
        valid_from: '2026-01-01T00:00:00Z',
        valid_until: null,
      });
      // The spring change of time (29 March, 23 hours), the autumn one (25 October, 25 hours),
      // and November.
      await sellEveryDay('2026-03-27', 4);
      await sellEveryDay('2026-10-23', 4);
      await sellEveryDay('2026-11-01', 30);
      await refresher.refresh();
    });

    it('matches the live figures over periods aligned on Paris days', async () => {
      // Act
      const month = await hybridAndLive(
        '2026-11-01 00:00 Europe/Paris',
        '2026-12-01 00:00 Europe/Paris',
      );
      const loyalMonth = await hybridAndLive(
        '2026-11-01 00:00 Europe/Paris',
        '2026-12-01 00:00 Europe/Paris',
        'loyalty',
      );

      // Assert
      expect(month.hybrid).toEqual(month.live);
      expect(loyalMonth.hybrid).toEqual(loyalMonth.live);
      expect(linesOf(month.hybrid, tenPercent)).toBe(120);
      expect(month.hybrid.map((row) => row.pricing_rule_id)).toEqual(
        [tenPercent, loyaltyThirty, evening, activatedLate, archivedEarly, permanent].map(String),
      );
    });

    it('matches the live figures over periods cut in the middle of days', async () => {
      // Act
      const midDays = await hybridAndLive('2026-11-03T13:00:00Z', '2026-11-20T08:30:00Z');
      const withinOneDay = await hybridAndLive('2026-11-10T09:00:00Z', '2026-11-10T20:00:00Z');
      const acrossActivation = await hybridAndLive('2026-11-05T12:00:00Z', '2026-11-06T12:00:00Z');

      // Assert
      expect(midDays.hybrid).toEqual(midDays.live);
      expect(withinOneDay.hybrid).toEqual(withinOneDay.live);
      expect(acrossActivation.hybrid).toEqual(acrossActivation.live);
      expect(linesOf(withinOneDay.hybrid, tenPercent)).toBe(2);
    });

    it('matches the live figures across both changes of time', async () => {
      // Act: whole Paris days, then mid-day ends, around 29 March and 25 October.
      const results = [
        await hybridAndLive('2026-03-29 00:00 Europe/Paris', '2026-03-30 00:00 Europe/Paris'),
        await hybridAndLive('2026-03-28T12:00:00Z', '2026-03-30T12:00:00Z'),
        await hybridAndLive('2026-10-25 00:00 Europe/Paris', '2026-10-26 00:00 Europe/Paris'),
        await hybridAndLive('2026-10-24T12:00:00Z', '2026-10-26T12:00:00Z'),
      ];

      // Assert
      for (const { hybrid, live } of results) {
        expect(hybrid).toEqual(live);
      }
      expect(linesOf(results[0]?.hybrid, tenPercent)).toBe(4);
      expect(linesOf(results[2]?.hybrid, tenPercent)).toBe(4);
    });

    it('adds the sales made since the last refresh, live', async () => {
      // Arrange: the refresh stamps the database's now(); pin it to that night instead, then sell
      // at REPORT_NOW, after it, and read until an hour later.
      await pool.query(
        `update materialized_view_refresh set refreshed_at = $1
         where view_name = 'rule_daily_stats_mv'`,
        [REFRESHED_AT],
      );
      const until = new Date(REPORT_NOW.getTime() + 3_600_000).toISOString();
      const before = await hybridAndLive('2026-11-01 00:00 Europe/Paris', until);
      await insertSaleWithLines(pool, REPORT_NOW.toISOString(), [
        coffeeLine([{ ruleId: permanent, discountCents: 45 }]),
      ]);

      // Act
      const after = await hybridAndLive('2026-11-01 00:00 Europe/Paris', until);

      // Assert
      expect(after.hybrid).toEqual(after.live);
      expect(linesOf(after.hybrid, permanent)).toBe(linesOf(before.hybrid, permanent) + 1);
    });

    it('counts a sale committed after the refresh on the day before it', async () => {
      // Arrange: a refresh snapshot taken at 00:05 Paris time, then a checkout stamped at 23:58
      // the day before that commits only now.
      await pool.query(
        `update materialized_view_refresh
         set refreshed_at = '2026-11-16 00:05 Europe/Paris'
         where view_name = 'rule_daily_stats_mv'`,
      );
      const period = ['2026-11-01 00:00 Europe/Paris', '2026-11-17 00:00 Europe/Paris'] as const;
      const before = await hybridAndLive(...period);
      await insertSaleWithLines(pool, await parisInstant('2026-11-15', '23:58'), [
        coffeeLine([{ ruleId: tenPercent, discountCents: 45 }]),
      ]);

      // Act
      const after = await hybridAndLive(...period);

      // Assert
      expect(after.hybrid).toEqual(after.live);
      expect(linesOf(after.hybrid, tenPercent)).toBe(linesOf(before.hybrid, tenPercent) + 1);
    });

    it('cuts the 23-hour day of the spring change of time at Paris midnights', async () => {
      // Act
      const { rows } = await pool.query<{ day: string; sales: string }>(
        `select to_char(sales_day, 'YYYY-MM-DD') as day, sum(sales)::text as sales
         from rule_daily_stats_mv
         where pricing_rule_id = $1 and sales_day between '2026-03-28' and '2026-03-30'
         group by sales_day
         order by sales_day`,
        [tenPercent],
      );
      const { days } = await reader.dailyStats(tenPercent, '2026-03-28', '2026-03-31');

      // Assert: 00:30 on the 29th is 23:30 UTC on the 28th; 23:30 on the 29th is 21:30 UTC.
      expect(rows.map(({ day, sales }) => [day, sales])).toEqual([
        ['2026-03-28', '4'],
        ['2026-03-29', '4'],
        ['2026-03-30', '4'],
      ]);
      expect(days.map(({ day, lines }) => [day, lines])).toEqual([
        ['2026-03-28', 4],
        ['2026-03-29', 4],
        ['2026-03-30', 4],
      ]);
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
      await refresher.refresh();
    });

    it('groups by Paris calendar day, across the change of time', async () => {
      // Act
      const { days } = await reader.dailyStats(tenPercent, '2026-10-24', '2026-10-27');

      // Assert
      expect(days).toEqual([
        { day: '2026-10-24', ...buildTenPercentCoffees(1) },
        { day: '2026-10-25', ...buildTenPercentCoffees(2) },
        { day: '2026-10-26', ...buildTenPercentCoffees(1) },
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
      const refreshedAt = await refresher.refresh();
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

    describe('what the export reads', () => {
      const closedUntilAfterRefreshAt = async (refreshedAt: string): Promise<string> => {
        await pool.query(
          `update materialized_view_refresh set refreshed_at = $1
           where view_name = 'rule_daily_stats_mv'`,
          [refreshedAt],
        );
        return refresher.closedUntil();
      };

      it('closes a day only once a refresh ran more than 15 minutes after its Paris midnight', async () => {
        // Act
        const at0010 = await closedUntilAfterRefreshAt('2026-11-16 00:10 Europe/Paris');
        const at0016 = await closedUntilAfterRefreshAt('2026-11-16 00:16 Europe/Paris');

        // Assert: closedUntil is the first day not closed.
        expect(at0010).toBe('2026-11-15');
        expect(at0016).toBe('2026-11-16');
      });

      it('places the boundary on Paris midnights across both changes of time', async () => {
        // Act: 00:10 / 00:16 in Paris on the day after each change, given in UTC.
        const springBefore = await closedUntilAfterRefreshAt('2026-03-29T22:10:00Z'); // UTC+2
        const springAfter = await closedUntilAfterRefreshAt('2026-03-29T22:16:00Z');
        const autumnBefore = await closedUntilAfterRefreshAt('2026-10-25T23:10:00Z'); // UTC+1
        const autumnAfter = await closedUntilAfterRefreshAt('2026-10-25T23:16:00Z');

        // Assert: a fixed offset or UTC days would get one of the four wrong.
        expect([springBefore, springAfter]).toEqual(['2026-03-29', '2026-03-30']);
        expect([autumnBefore, autumnAfter]).toEqual(['2026-10-25', '2026-10-26']);
      });

      it('reads the daily rows of the period by Paris day, `to` excluded', async () => {
        // Act
        const rows = await reader.dailyActivity('2026-10-24', '2026-10-26');

        // Assert
        expect(rows).toEqual([
          {
            day: '2026-10-24',
            ruleId: tenPercent,
            segmentCode: 'standard',
            lines: 1,
            units: 1,
            revenueCents: 405,
            discountCents: 45,
            sales: 1,
            basketCents: 405,
            eligibleSales: 1,
          },
          {
            day: '2026-10-25',
            ruleId: tenPercent,
            segmentCode: 'standard',
            lines: 2,
            units: 2,
            revenueCents: 810,
            discountCents: 90,
            sales: 2,
            basketCents: 810,
            eligibleSales: 2,
          },
        ]);
      });
    });
  });
});
