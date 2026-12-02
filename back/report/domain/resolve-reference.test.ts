import { describe, expect, it } from 'vitest';
import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import { resolveReference } from './resolve-reference.ts';

const NOVEMBER = { from: new Date('2026-11-01T00:00:00Z'), to: new Date('2026-12-01T00:00:00Z') };

describe('resolveReference', () => {
  it('defaults to the period of the same length just before', () => {
    // Act & Assert
    // 01:00 in Paris on 1 November (winter), so 01:00 in Paris on 2 October (summer).
    expect(resolveReference(NOVEMBER, {})).toEqual({
      from: new Date('2026-10-01T23:00:00Z'),
      to: NOVEMBER.from,
    });
  });

  it('keeps a reference of the same length that does not overlap', () => {
    // Arrange
    const august = { from: new Date('2026-08-01T00:00:00Z'), to: new Date('2026-08-31T00:00:00Z') };

    // Act & Assert
    expect(resolveReference(NOVEMBER, august)).toEqual(august);
  });

  describe.each([
    // Paris moves to summer time on Sunday 29 March 2026: the week lasts 167 hours.
    {
      change: 'March',
      week: { from: '2026-03-22T23:00:00Z', to: '2026-03-29T22:00:00Z' },
      weekBefore: { from: '2026-03-15T23:00:00Z', to: '2026-03-22T23:00:00Z' },
    },
    // Paris goes back to winter time on Sunday 25 October 2026: the week lasts 169 hours.
    {
      change: 'October',
      week: { from: '2026-10-18T22:00:00Z', to: '2026-10-25T23:00:00Z' },
      weekBefore: { from: '2026-10-11T22:00:00Z', to: '2026-10-18T22:00:00Z' },
    },
  ])('a Paris week, Monday to Monday, across the $change change of time', (dates) => {
    const week = { from: new Date(dates.week.from), to: new Date(dates.week.to) };
    const weekBefore = { from: new Date(dates.weekBefore.from), to: new Date(dates.weekBefore.to) };

    it('defaults to the calendar week before, Monday midnight in Paris', () => {
      // Act & Assert
      expect(resolveReference(week, {})).toEqual(weekBefore);
    });

    it('accepts the week before as a reference of the same length', () => {
      // Act & Assert
      expect(resolveReference(week, weekBefore)).toEqual(weekBefore);
    });

    it('rejects a reference of the same duration in hours, an hour off in Paris', () => {
      // Arrange
      const sameHours = {
        from: new Date(2 * week.from.getTime() - week.to.getTime()),
        to: week.from,
      };

      // Act & Assert
      expect(() => resolveReference(week, sameHours)).toThrow(InvalidReportPeriodError);
    });
  });

  it.each([
    ['one bound only', { from: new Date('2026-08-01T00:00:00Z') }],
    [
      'another length',
      { from: new Date('2026-08-01T00:00:00Z'), to: new Date('2026-09-01T00:00:00Z') },
    ],
    [
      'an overlap',
      { from: new Date('2026-11-15T00:00:00Z'), to: new Date('2026-12-15T00:00:00Z') },
    ],
    ['an empty reference', { from: NOVEMBER.from, to: NOVEMBER.from }],
  ])('rejects %s', (_case, reference) => {
    // Act & Assert
    expect(() => resolveReference(NOVEMBER, reference)).toThrow(InvalidReportPeriodError);
  });
});
