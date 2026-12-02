import { describe, expect, it } from 'vitest';
import { Money } from './money.ts';

describe('Money', () => {
  it.each([-1, 0.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('refuses %s cents', (cents) => {
    const attempt = (): Money => Money.ofCents(cents);

    expect(attempt).toThrow(RangeError);
  });

  it('adds, multiplies and subtracts in whole cents', () => {
    const price = Money.ofCents(250);

    const left = price.times(3).plus(Money.ofCents(10)).minus(Money.ofCents(60));

    expect(left.cents).toBe(700);
  });

  it('never goes below zero', () => {
    const attempt = (): Money => Money.ofCents(10).minus(Money.ofCents(11));

    expect(attempt).toThrow(RangeError);
  });

  it.each([
    { basisPoints: 3333, cents: 200, expected: 67 },
    { basisPoints: 5000, cents: 1, expected: 1 },
    { basisPoints: 4999, cents: 1, expected: 0 },
  ])('takes $basisPoints basis points of $cents cents, half up: $expected', (example) => {
    const amount = Money.ofCents(example.cents);

    const share = amount.percentage(example.basisPoints);

    expect(share.cents).toBe(example.expected);
  });

  it('caps an amount with atMost and compares by value', () => {
    const amount = Money.ofCents(300);

    const capped = amount.atMost(Money.ofCents(120));

    expect(capped.equals(Money.ofCents(120))).toBe(true);
    expect(capped.compareTo(amount)).toBeLessThan(0);
  });

  it('sums a list, zero when empty', () => {
    const amounts = [Money.ofCents(1), Money.ofCents(2)];

    const totals = [Money.sum(amounts), Money.sum([])];

    expect(totals.map((total) => total.cents)).toEqual([3, 0]);
  });
});
