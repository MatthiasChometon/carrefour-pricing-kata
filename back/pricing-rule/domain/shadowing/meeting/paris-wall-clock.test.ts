import { describe, expect, it } from 'vitest';
import { parisWallClockOf } from './paris-wall-clock.ts';

describe('parisWallClockOf', () => {
  it.each([
    ['winter (UTC+1)', '2026-01-15T11:30:15.250Z', '2026-01-15T12:30:15.250Z'],
    ['summer (UTC+2)', '2026-07-15T11:30:15.250Z', '2026-07-15T13:30:15.250Z'],
    [
      'the last instant before the spring change',
      '2026-03-29T00:59:59.999Z',
      '2026-03-29T01:59:59.999Z',
    ],
    ['the spring change', '2026-03-29T01:00:00Z', '2026-03-29T03:00:00Z'],
    ['the first 02:30 of the autumn change', '2026-10-25T00:30:00Z', '2026-10-25T02:30:00Z'],
    ['the second 02:30 of the autumn change', '2026-10-25T01:30:00Z', '2026-10-25T02:30:00Z'],
  ])('reads the Paris time at %s', (_moment, instant, shown) => {
    // Act & Assert
    expect(parisWallClockOf(new Date(instant))).toBe(Date.parse(shown));
  });
});
