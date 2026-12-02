import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Money } from '../domain/money/money.ts';
import {
  buyXGetY,
  fixedAmount,
  percentage as percentageOff,
} from '../testing/candidate.builder.ts';
import { insertCategory, insertProduct, validEan } from '../../catalog/testing/public.ts';
import {
  buildPricingRule,
  insertPricingRule,
  type PricingRuleRow,
} from '../../pricing-rule/testing/public.ts';
import { createTestPool } from '../../shared/infrastructure/testing/test-pool.ts';
import { clearTestData } from '../../testing/clear-test-data.ts';
import type { CandidateQuery } from '../domain/candidates/candidate-query.type.ts';
import { QUOTE_NOW } from '../testing/test-clock.ts';
import { insertTimeWindow } from '../testing/time-window.builder.ts';
import { PgCandidateRuleFinder } from './pg-candidate-rule-finder.ts';

describe('PgCandidateRuleFinder', () => {
  let pool: Pool;
  let finder: PgCandidateRuleFinder;
  let categoryId: number;
  let productId: number;

  /** An active rule on the test product, valid from 2026-09-01T00:00Z to 2026-12-01T00:00Z. */
  const activeRule = (overrides: Partial<PricingRuleRow> = {}): Promise<number> =>
    insertPricingRule(pool, buildPricingRule(productId, { status: 'active', ...overrides }));

  const query = (overrides: Partial<CandidateQuery> = {}): CandidateQuery => ({
    productIds: [productId],
    segmentCode: 'standard',
    at: QUOTE_NOW,
    ...overrides,
  });

  /** The ids of the candidate rules of the test product. */
  const candidateIds = async (overrides: Partial<CandidateQuery> = {}): Promise<number[]> => {
    const search = await finder.find(query(overrides));
    return search.products[0]?.candidates.map((candidate) => candidate.id) ?? [];
  };

  beforeAll(() => {
    pool = createTestPool();
    finder = new PgCandidateRuleFinder(pool);
  });

  beforeEach(async () => {
    await clearTestData(pool);
    categoryId = await insertCategory(pool);
    productId = await insertProduct(pool, categoryId, { basePriceCents: 450 });
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('products and discounts', () => {
    it('returns each product with its price and its candidates in domain shape', async () => {
      const percentage = await activeRule({
        name: 'Third off',
        percentage_off: 33.33,
        priority: 5,
      });
      const fixed = await activeRule({
        name: 'Thirty cents',
        kind: 'fixed_amount',
        percentage_off: null,
        amount_off_cents: 30,
        stackable: true,
      });
      const bogo = await activeRule({
        name: 'Two plus one',
        kind: 'buy_x_get_y',
        percentage_off: null,
        buy_quantity: 2,
        get_quantity: 1,
      });

      const search = await finder.find(query());

      expect(search).toEqual({
        segmentKnown: true,
        products: [
          {
            id: productId,
            label: 'Test product',
            unitPrice: Money.ofCents(450),
            candidates: [
              {
                id: percentage,
                name: 'Third off',
                priority: 5,
                stackable: false,
                discount: percentageOff(3333),
              },
              {
                id: fixed,
                name: 'Thirty cents',
                priority: 0,
                stackable: true,
                discount: fixedAmount(30),
              },
              {
                id: bogo,
                name: 'Two plus one',
                priority: 0,
                stackable: false,
                discount: buyXGetY(2, 1),
              },
            ],
          },
        ],
      });
    });

    it('leaves unknown product ids out, and keeps the order of the request', async () => {
      const other = await insertProduct(pool, categoryId, { ean: validEan(2) });

      const search = await finder.find(query({ productIds: [other, 999_999, productId] }));

      expect(search.products.map((product) => product.id)).toEqual([other, productId]);
    });

    it('still answers for the segment when no product exists', async () => {
      const search = await finder.find(query({ productIds: [999_999] }));

      expect(search).toEqual({ segmentKnown: true, products: [] });
    });

    it('tells an unknown segment', async () => {
      const search = await finder.find(query({ segmentCode: 'vip' }));

      expect(search.segmentKnown).toBe(false);
    });

    it('reads a 20-product basket in a single query', async () => {
      const productIds = [productId];
      for (let sequence = 2; sequence <= 20; sequence++) {
        productIds.push(await insertProduct(pool, categoryId, { ean: validEan(sequence) }));
      }
      await activeRule({ product_id: null, category_id: categoryId });
      const sentQueries = vi.spyOn(pool, 'query');

      const search = await finder.find(query({ productIds }));

      expect(sentQueries).toHaveBeenCalledTimes(1);
      expect(search.products).toHaveLength(20);
      expect(search.products.every((product) => product.candidates.length === 1)).toBe(true);
      sentQueries.mockRestore();
    });
  });

  describe('target', () => {
    it('keeps rules on the product or on its category, not on others', async () => {
      const otherCategory = await insertCategory(pool, 'bakery');
      const otherProduct = await insertProduct(pool, categoryId, { ean: validEan(2) });
      const onProduct = await activeRule();
      const onCategory = await activeRule({ product_id: null, category_id: categoryId });
      await activeRule({ product_id: otherProduct });
      await activeRule({ product_id: null, category_id: otherCategory });

      expect(await candidateIds()).toEqual([onProduct, onCategory]);
    });
  });

  describe('status', () => {
    it('keeps only active rules: draft and archived ones are left out', async () => {
      const active = await activeRule();
      await activeRule({ status: 'draft' });
      await activeRule({ status: 'archived' });

      expect(await candidateIds()).toEqual([active]);
    });
  });

  describe('segment', () => {
    it.each([
      { segmentCode: 'standard', expected: ['all segments'] },
      { segmentCode: 'loyalty', expected: ['all segments', 'loyalty'] },
      { segmentCode: 'pass', expected: ['all segments', 'pass'] },
    ])(
      'for $segmentCode: rules with no segment plus rules of $segmentCode',
      async ({ segmentCode, expected }) => {
        await activeRule({ name: 'all segments', segment_code: null });
        await activeRule({ name: 'loyalty', segment_code: 'loyalty' });
        await activeRule({ name: 'pass', segment_code: 'pass' });

        const search = await finder.find(query({ segmentCode }));

        expect(search.products[0]?.candidates.map((candidate) => candidate.name)).toEqual(expected);
      },
    );
  });

  describe('validity period: valid_from inclusive, valid_until exclusive', () => {
    const VALID_FROM = '2026-11-01T00:00:00Z';
    const VALID_UNTIL = '2026-11-08T00:00:00Z';

    it.each([
      { case: 'one millisecond before valid_from', at: '2026-10-31T23:59:59.999Z', inForce: false },
      { case: 'at valid_from exactly', at: VALID_FROM, inForce: true },
      { case: 'one millisecond before valid_until', at: '2026-11-07T23:59:59.999Z', inForce: true },
      { case: 'at valid_until exactly', at: VALID_UNTIL, inForce: false },
    ])('$case: in force = $inForce', async ({ at, inForce }) => {
      const rule = await activeRule({ valid_from: VALID_FROM, valid_until: VALID_UNTIL });

      const ids = await candidateIds({ at: new Date(at) });

      expect(ids).toEqual(inForce ? [rule] : []);
    });

    it('treats a rule with no valid_until as open-ended', async () => {
      const rule = await activeRule({ valid_until: null });

      expect(await candidateIds({ at: new Date('2030-01-01T00:00:00Z') })).toEqual([rule]);
    });
  });

  describe('time windows, read in Europe/Paris wall-clock time', () => {
    const windowedRule = async (
      ...windows: { isoWeekday: number; startsAt: string; endsAt: string }[]
    ): Promise<number> => {
      // Valid since before March 2026, so the spring-forward cases are inside the period too.
      const rule = await activeRule({ valid_from: '2026-01-01T00:00:00Z' });
      for (const window of windows) {
        await insertTimeWindow(pool, rule, window);
      }
      return rule;
    };

    it.each([
      // Saturday 24 October 2026, summer time (UTC+2).
      { case: 'Sat 17:30 Paris, summer time', at: '2026-10-24T15:30:00Z', inForce: true },
      { case: 'Sat 19:30 Paris, summer time', at: '2026-10-24T17:30:00Z', inForce: false },
      // Sunday 25 October 2026, clocks went back at 03:00: winter time (UTC+1).
      {
        case: 'Sun 16:30 Paris, winter time (15:30 UTC)',
        at: '2026-10-25T15:30:00Z',
        inForce: false,
      },
      {
        case: 'Sun 17:30 Paris, winter time (16:30 UTC)',
        at: '2026-10-25T16:30:00Z',
        inForce: true,
      },
      { case: 'Sun 18:59:59 Paris, winter time', at: '2026-10-25T17:59:59Z', inForce: true },
      { case: 'Sun 19:00 Paris, end excluded', at: '2026-10-25T18:00:00Z', inForce: false },
    ])('17:00-19:00 on weekends, across the DST change — $case', async ({ at, inForce }) => {
      const rule = await windowedRule(
        { isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' },
        { isoWeekday: 7, startsAt: '17:00', endsAt: '19:00' },
      );

      expect(await candidateIds({ at: new Date(at) })).toEqual(inForce ? [rule] : []);
    });

    it.each([
      { case: 'Fri 21:59:59 Paris, before the start', at: '2026-11-13T20:59:59Z', inForce: false },
      { case: 'Fri 22:00 Paris, start included', at: '2026-11-13T21:00:00Z', inForce: true },
      { case: 'Fri 23:59:59 Paris, before 24:00', at: '2026-11-13T22:59:59Z', inForce: true },
      {
        case: 'Sat 00:00 Paris, already the next weekday',
        at: '2026-11-13T23:00:00Z',
        inForce: false,
      },
      {
        case: 'Sat 00:30 Paris though still Friday in UTC',
        at: '2026-11-13T23:30:00Z',
        inForce: false,
      },
    ])('22:00-24:00 on Friday, around midnight — $case', async ({ at, inForce }) => {
      const rule = await windowedRule({ isoWeekday: 5, startsAt: '22:00', endsAt: '24:00' });

      expect(await candidateIds({ at: new Date(at) })).toEqual(inForce ? [rule] : []);
    });

    it.each([
      { case: 'Fri 20:59:59 Paris, before the end', at: '2026-11-13T19:59:59Z', inForce: true },
      {
        case: 'Fri 21:00 Paris, same weekday, end excluded',
        at: '2026-11-13T20:00:00Z',
        inForce: false,
      },
    ])('18:00-21:00 on Friday, its exclusive end — $case', async ({ at, inForce }) => {
      const rule = await windowedRule({ isoWeekday: 5, startsAt: '18:00', endsAt: '21:00' });

      expect(await candidateIds({ at: new Date(at) })).toEqual(inForce ? [rule] : []);
    });

    it.each([
      // Sunday 29 March 2026, last Sunday of March: clocks jump from 02:00 to 03:00 (UTC+1 to +2).
      { case: 'Sun 01:59:59 Paris, winter time', at: '2026-03-29T00:59:59Z', inForce: false },
      {
        case: 'Sun 03:00 Paris, summer time, right after the jump',
        at: '2026-03-29T01:00:00Z',
        inForce: true,
      },
      { case: 'Sun 03:59:59 Paris, summer time', at: '2026-03-29T01:59:59Z', inForce: true },
      { case: 'Sun 04:00 Paris, end excluded', at: '2026-03-29T02:00:00Z', inForce: false },
    ])(
      '02:00-04:00 on Sunday, across the spring-forward change — $case',
      async ({ at, inForce }) => {
        const rule = await windowedRule({ isoWeekday: 7, startsAt: '02:00', endsAt: '04:00' });

        expect(await candidateIds({ at: new Date(at) })).toEqual(inForce ? [rule] : []);
      },
    );

    it.each([
      {
        case: 'Sat 17:30 Paris, winter time (16:30 UTC)',
        at: '2026-03-28T16:30:00Z',
        inForce: true,
      },
      {
        case: 'Sun 16:30 Paris, summer time (14:30 UTC)',
        at: '2026-03-29T14:30:00Z',
        inForce: false,
      },
      {
        case: 'Sun 17:30 Paris, summer time (15:30 UTC)',
        at: '2026-03-29T15:30:00Z',
        inForce: true,
      },
      {
        case: 'Sun 19:00 Paris, summer time, end excluded',
        at: '2026-03-29T17:00:00Z',
        inForce: false,
      },
    ])(
      '17:00-19:00 on weekends, across the spring-forward change — $case',
      async ({ at, inForce }) => {
        const rule = await windowedRule(
          { isoWeekday: 6, startsAt: '17:00', endsAt: '19:00' },
          { isoWeekday: 7, startsAt: '17:00', endsAt: '19:00' },
        );

        expect(await candidateIds({ at: new Date(at) })).toEqual(inForce ? [rule] : []);
      },
    );

    it('opens a Saturday 00:00 window while it is still Friday in UTC', async () => {
      const rule = await windowedRule({ isoWeekday: 6, startsAt: '00:00', endsAt: '02:00' });

      expect(await candidateIds({ at: new Date('2026-11-13T23:30:00Z') })).toEqual([rule]);
    });

    it.each([
      { day: 'Monday 16 November 2026', at: '2026-11-16T11:00:00Z', expected: 'iso 1' },
      { day: 'Wednesday 18 November 2026', at: '2026-11-18T11:00:00Z', expected: 'iso 3' },
      { day: 'Sunday 22 November 2026', at: '2026-11-22T11:00:00Z', expected: 'iso 7' },
    ])('maps $day to its ISO weekday ($expected)', async ({ at, expected }) => {
      for (const isoWeekday of [1, 3, 7]) {
        const rule = await activeRule({ name: `iso ${String(isoWeekday)}` });
        await insertTimeWindow(pool, rule, { isoWeekday, startsAt: '00:00', endsAt: '24:00' });
      }

      const search = await finder.find(query({ at: new Date(at) }));

      expect(search.products[0]?.candidates.map((candidate) => candidate.name)).toEqual([expected]);
    });

    it('keeps a rule with several windows when any one of them matches', async () => {
      const rule = await windowedRule(
        { isoWeekday: 4, startsAt: '08:00', endsAt: '09:00' },
        { isoWeekday: 4, startsAt: '09:30', endsAt: '10:30' },
      );

      // QUOTE_NOW: Thursday 12 November 2026, 10:00 in Paris.
      expect(await candidateIds()).toEqual([rule]);
    });
  });
});
