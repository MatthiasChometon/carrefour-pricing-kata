import { describe, expect, it } from 'vitest';
import type { ClientAddress } from './client-address.type.ts';
import { createIpRangeMatcher } from './create-ip-range-matcher.ts';
import { resolveClientIp } from './resolve-client-ip.ts';

const isCloudflarePeer = createIpRangeMatcher(['172.64.0.0/13', '2606:4700::/32']);

const viaCloudflare: ClientAddress = {
  ip: '198.51.100.7',
  peer: '172.70.1.1',
  cfConnectingIp: '198.51.100.7',
};

describe('resolveClientIp', () => {
  it('takes CF-Connecting-IP from a peer inside the Cloudflare ranges', () => {
    expect(resolveClientIp(viaCloudflare, isCloudflarePeer)).toBe('198.51.100.7');
  });

  it('takes it from an IPv6 Cloudflare peer, and accepts an IPv6 visitor', () => {
    const address = { ...viaCloudflare, peer: '2606:4700::1', cfConnectingIp: ' 2001:db8::1 ' };

    expect(resolveClientIp(address, isCloudflarePeer)).toBe('2001:db8::1');
  });

  it('recognises an IPv4 Cloudflare peer seen through a dual-stack socket', () => {
    const address = { ...viaCloudflare, peer: '::ffff:172.70.1.1' };

    expect(resolveClientIp(address, isCloudflarePeer)).toBe('198.51.100.7');
  });

  it.each<[string, Partial<ClientAddress>, boolean]>([
    ['the deployment does not trust Cloudflare', {}, false],
    ['the peer is outside the Cloudflare ranges', { peer: '203.0.113.50' }, true],
    ['the peer is unknown', { peer: undefined }, true],
    ['the header is not an IP address', { cfConnectingIp: 'evil, 10.0.0.1' }, true],
    ['the header is repeated', { cfConnectingIp: ['198.51.100.7', '10.0.0.1'] }, true],
    ['the header is missing', { cfConnectingIp: undefined }, true],
  ])('keeps req.ip when %s', (_label, overrides, trusted) => {
    const address = { ...viaCloudflare, ip: '203.0.113.50', ...overrides };

    expect(resolveClientIp(address, trusted ? isCloudflarePeer : undefined)).toBe('203.0.113.50');
  });
});
