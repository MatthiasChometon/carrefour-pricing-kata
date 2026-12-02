import { describe, expect, it } from 'vitest';
import {
  addDays,
  isDay,
  parisDayStart,
  parisWallTimeToInstant,
  toParisDay,
  toParisWallTime,
} from './paris-time';

describe('parisWallTimeToInstant', () => {
  it.each([
    ['winter, one hour ahead of UTC', '2026-12-02T10:00', '2026-12-02T09:00:00.000Z'],
    ['summer, two hours ahead of UTC', '2026-07-01T10:00', '2026-07-01T08:00:00.000Z'],
    ['midnight starts the Paris day', '2026-11-01T00:00', '2026-10-31T23:00:00.000Z'],
    [
      'a time the spring change skips moves forward',
      '2026-03-29T02:30',
      '2026-03-29T01:30:00.000Z',
    ],
    [
      'a time the autumn change repeats is its first one',
      '2026-10-25T02:30',
      '2026-10-25T00:30:00.000Z',
    ],
  ])('reads %s', (_case, wallTime, instant) => {
    expect(parisWallTimeToInstant(wallTime)?.toISOString()).toBe(instant);
  });

  it.each(['', '2026-12-02', '2026-02-31T10:00', '2026-12-02T25:00', '2026-12-02 10:00'])(
    'refuses %j',
    (wallTime) => {
      expect(parisWallTimeToInstant(wallTime)).toBeUndefined();
    },
  );
});

describe('toParisWallTime', () => {
  it('shows an instant on the Paris clock', () => {
    expect(toParisWallTime(new Date('2026-12-02T09:00:00Z'))).toBe('2026-12-02T10:00');
    expect(toParisWallTime(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02T00:30');
  });

  it('round-trips with parisWallTimeToInstant', () => {
    for (const wallTime of ['2026-01-15T08:45', '2026-06-30T23:59', '2026-10-25T01:59']) {
      const instant = parisWallTimeToInstant(wallTime);
      expect(instant && toParisWallTime(instant)).toBe(wallTime);
    }
  });
});

describe('Paris days', () => {
  it('gives the Paris day of an instant, not the UTC one', () => {
    expect(toParisDay(new Date('2026-11-30T23:30:00Z'))).toBe('2026-12-01');
  });

  it('starts a day at Paris midnight', () => {
    expect(parisDayStart('2026-12-01')?.toISOString()).toBe('2026-11-30T23:00:00.000Z');
  });

  it('moves a day across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-02', -30)).toBe('2026-11-02');
  });

  it.each([
    ['2026-12-02', true],
    ['2026-02-29', false],
    ['2028-02-29', true],
    ['02/12/2026', false],
  ])('knows whether %j is a day', (text, expected) => {
    expect(isDay(text)).toBe(expected);
  });
});
