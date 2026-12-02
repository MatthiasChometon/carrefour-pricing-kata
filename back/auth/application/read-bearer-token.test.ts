import { describe, expect, it } from 'vitest';
import { readBearerToken } from './read-bearer-token.ts';

describe('readBearerToken', () => {
  it.each(['Bearer', 'bearer', 'BEARER', 'bEaReR'])('accepts the %s scheme', (scheme) => {
    expect(readBearerToken(`${scheme} a.b.c`)).toBe('a.b.c');
  });

  it.each([
    ['no header', undefined],
    ['another scheme', 'Basic dXNlcjpwYXNz'],
    ['a missing token', 'Bearer '],
    ['two tokens', 'Bearer a.b.c d.e.f'],
  ])('reads nothing from %s', (_label, authorization) => {
    expect(readBearerToken(authorization)).toBeUndefined();
  });
});
