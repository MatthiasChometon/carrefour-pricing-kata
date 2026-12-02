import { describe, expect, it } from 'vitest';
import { instantAtParisWallClock, parisLengthOf, parisWallClockOf } from './paris-wall-clock.ts';

const HOUR = 3_600_000;

describe('Paris wall clock', () => {
  it.each([
    ['winter (UTC+1)', '2026-01-15T11:30:15.250Z', '2026-01-15T12:30:15.250Z'],
    ['summer (UTC+2)', '2026-07-15T11:30:15.250Z', '2026-07-15T13:30:15.250Z'],
  ])('reads the Paris time in %s', (_season, instant, shown) => {
    // Act & Assert
    expect(parisWallClockOf(new Date(instant))).toBe(Date.parse(shown));
  });

  it('finds back the instant a Paris clock shows a time', () => {
    // Act & Assert
    expect(instantAtParisWallClock(Date.parse('2026-07-15T13:30:00Z'))).toEqual(
      new Date('2026-07-15T11:30:00Z'),
    );
  });

  it('counts the spring change day as 24 hours of calendar, 23 of duration', () => {
    // Arrange: Sunday 29 March 2026, midnight to midnight in Paris.
    const day = { from: new Date('2026-03-28T23:00:00Z'), to: new Date('2026-03-29T22:00:00Z') };

    // Act & Assert
    expect(day.to.getTime() - day.from.getTime()).toBe(23 * HOUR);
    expect(parisLengthOf(day)).toBe(24 * HOUR);
  });
});
