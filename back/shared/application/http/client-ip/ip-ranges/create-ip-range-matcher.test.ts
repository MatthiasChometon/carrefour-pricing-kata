import { describe, expect, it } from 'vitest';
import { createIpRangeMatcher } from './create-ip-range-matcher.ts';

describe('createIpRangeMatcher', () => {
  const isTrusted = createIpRangeMatcher(['172.64.0.0/13', '2606:4700::/32', '10.1.2.3/16']);

  it.each(['172.70.1.1', '2606:4700::1', '::ffff:172.70.1.1', '::FFFF:172.70.1.1'])(
    'matches %s',
    (address) => {
      expect(isTrusted(address)).toBe(true);
    },
  );

  it('matches an upper-case IPv6 address', () => {
    expect(isTrusted('2606:4700:0:0:0:0:0:ABCD')).toBe(true);
  });

  it('ignores the host bits of a range: 10.1.2.3/16 covers 10.1.0.0 to 10.1.255.255', () => {
    expect(isTrusted('10.1.200.9')).toBe(true);
    expect(isTrusted('10.2.0.1')).toBe(false);
  });

  it.each([
    ['an address outside every range', '203.0.113.5'],
    ['an IPv4-mapped address outside the ranges', '::ffff:203.0.113.5'],
    ['an IPv6 address outside the ranges', '2001:db8::1'],
    ['something that is not an address', 'localhost'],
    ['an empty string', ''],
  ])('refuses %s', (_label, address) => {
    expect(isTrusted(address)).toBe(false);
  });

  it('refuses an unknown peer (closed socket)', () => {
    expect(isTrusted(undefined)).toBe(false);
  });

  it('matches nothing without ranges', () => {
    expect(createIpRangeMatcher([])('127.0.0.1')).toBe(false);
  });

  it('throws at startup on a range it cannot read', () => {
    expect(() => createIpRangeMatcher(['0.0.0.0/0'])).toThrow(/0\.0\.0\.0\/0/);
  });
});
