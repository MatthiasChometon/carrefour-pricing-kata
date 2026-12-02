import { describe, expect, it } from 'vitest';
import { centsToEuroText, eurosToCents } from './money';

describe('eurosToCents', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12,50', 1250],
    [' 0.01 ', 1],
    ['0', 0],
    ['19.99', 1999],
    // 0.1 + 0.2 territory: no float ever touches the amount.
    ['1234567.89', 123456789],
  ])('reads %j as %i cents', (typed, cents) => {
    expect(eurosToCents(typed)).toBe(cents);
  });

  it.each(['', 'abc', '1.234', '-1', '1e3', '12.', '.5', '1 000'])('refuses %j', (typed) => {
    expect(eurosToCents(typed)).toBeUndefined();
  });
});

describe('centsToEuroText', () => {
  it.each([
    [1250, '12.50'],
    [1, '0.01'],
    [0, '0.00'],
    [100, '1.00'],
  ])('writes %i cents as %j', (cents, text) => {
    expect(centsToEuroText(cents)).toBe(text);
  });

  it('round-trips with eurosToCents', () => {
    for (const cents of [1, 99, 100, 12_345, 999_999]) {
      expect(eurosToCents(centsToEuroText(cents))).toBe(cents);
    }
  });
});
