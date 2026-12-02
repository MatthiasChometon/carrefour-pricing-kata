import { describe, expect, it } from 'vitest';
import { trustedClientIp } from './trusted-client-ip';

describe('trustedClientIp', () => {
  it.each([
    ['no trusted proxy: any header is the client lying', '6.6.6.6', 0, undefined],
    ['no header', null, 1, undefined],
    ['one proxy: its own entry, on the right', '6.6.6.6, 203.0.113.7', 1, '203.0.113.7'],
    [
      'two proxies: the entry the outer one wrote',
      '6.6.6.6, 203.0.113.7, 10.0.0.2',
      2,
      '203.0.113.7',
    ],
    ['fewer entries than proxies', '203.0.113.7', 2, undefined],
    ['an empty entry', '6.6.6.6, ', 1, undefined],
  ])('%s', (_label, header, hops, expected) => {
    expect(trustedClientIp(header, hops)).toBe(expected);
  });
});
