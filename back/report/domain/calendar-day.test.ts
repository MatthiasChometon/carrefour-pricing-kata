import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, parisDayOf } from './calendar-day.ts';

describe('calendar days of Paris', () => {
  it.each([
    ['2026-11-30T22:59:59Z', '2026-11-30'],
    ['2026-11-30T23:00:00Z', '2026-12-01'],
    ['2026-07-14T21:59:59Z', '2026-07-14'],
    ['2026-07-14T22:00:00Z', '2026-07-15'],
  ])('%s is %s in Paris', (instant, day) => {
    // Act & Assert
    expect(parisDayOf(new Date(instant))).toBe(day);
  });

  it('counts calendar days across a change of time', () => {
    // Act & Assert
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
    expect(addDays('2026-10-26', -2)).toBe('2026-10-24');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
