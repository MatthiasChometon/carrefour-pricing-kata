import { describe, expect, it } from 'vitest';
import { isPositiveId, parsePositiveId } from './positive-id';

describe('parsePositiveId', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
  ])('reads %s', (text, id) => {
    expect(parsePositiveId(text)).toBe(id);
  });

  it.each(['', ' 1', '0', '01', '-1', '1.5', '1e3', 'abc', 'NaN', '9007199254740992'])(
    'refuses %j',
    (text) => {
      expect(parsePositiveId(text)).toBeUndefined();
    },
  );
});

describe('isPositiveId', () => {
  it.each([1, 7, Number.MAX_SAFE_INTEGER])('accepts %d', (value) => {
    expect(isPositiveId(value)).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1', null, undefined])(
    'refuses %j',
    (value) => {
      expect(isPositiveId(value)).toBe(false);
    },
  );
});
