import { describe, expect, it } from 'vitest';
import { parseCidr } from './parse-cidr.ts';

describe('parseCidr', () => {
  it.each([
    ['173.245.48.0/20', { address: '173.245.48.0', prefix: 20, family: 'ipv4' }],
    [' 2a06:98c0::/29 ', { address: '2a06:98c0::', prefix: 29, family: 'ipv6' }],
    ['127.0.0.1/32', { address: '127.0.0.1', prefix: 32, family: 'ipv4' }],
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
  ])('refuses %s', (text) => {
    expect(parseCidr(text)).toBeUndefined();
  });
});
