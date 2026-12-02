import { describe, expect, it } from 'vitest';
import { parseCidr } from './parse-cidr.ts';

describe('parseCidr', () => {
  it.each([
    ['173.245.48.0/20', { address: '173.245.48.0', prefix: 20, family: 'ipv4' }],
    [' 2a06:98c0::/29 ', { address: '2a06:98c0::', prefix: 29, family: 'ipv6' }],
    ['127.0.0.1/32', { address: '127.0.0.1', prefix: 32, family: 'ipv4' }],
    ['10.0.0.0/8', { address: '10.0.0.0', prefix: 8, family: 'ipv4' }],
    ['2001:db8::/16', { address: '2001:db8::', prefix: 16, family: 'ipv6' }],
  ])('reads %s', (text, expected) => {
    expect(parseCidr(text)).toEqual(expected);
  });

  it.each([
    '173.245.48.0',
    '173.245.48.0/33',
    '2400:cb00::/129',
    'cloudflare/8',
    '10.0.0.0/8/1',
    '10.0.0.0/x',
    '0.0.0.0/0',
    '10.0.0.0/7',
    '::/0',
    '2001:db8::/15',
    'fe80::1%eth0/64',
    'fe80::%25/64',
  ])('refuses %s', (text) => {
    expect(parseCidr(text)).toBeUndefined();
  });
});
