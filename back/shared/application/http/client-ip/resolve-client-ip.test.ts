import { describe, expect, it } from 'vitest';
import type { ClientAddress } from './client-address.type.ts';
import type { ClientIpTrust } from './trusted-proxies/client-ip-trust.type.ts';
import { createIpRangeMatcher } from './ip-ranges/create-ip-range-matcher.ts';
import { createTrustedProxyMatcher } from './trusted-proxies/create-trusted-proxy-matcher.ts';
import { resolveClientIp } from './resolve-client-ip.ts';

const isCloudflarePeer = createIpRangeMatcher(['172.64.0.0/13', '2606:4700::/32']);

/** Cloudflare trusted, plus a BFF in 10.0.0.0/24. */
const behindCloudflareAndBff: ClientIpTrust = {
  isCloudflarePeer,
  isTrustedProxy: createTrustedProxyMatcher(['10.0.0.0/24'], isCloudflarePeer),
};

const bffOnly: ClientIpTrust = {
  isCloudflarePeer: undefined,
  isTrustedProxy: createTrustedProxyMatcher(['10.0.0.0/24'], undefined),
};

const viaCloudflare: ClientAddress = {
  ip: '198.51.100.7',
  peer: '172.70.1.1',
  cfConnectingIp: '198.51.100.7',
};

describe('resolveClientIp', () => {
  it('takes CF-Connecting-IP from a peer inside the Cloudflare ranges', () => {
    expect(resolveClientIp(viaCloudflare, behindCloudflareAndBff)).toBe('198.51.100.7');
  });

  it('takes it from an IPv6 Cloudflare peer, and accepts an IPv6 visitor', () => {
    const address = { ...viaCloudflare, peer: '2606:4700::1', cfConnectingIp: ' 2001:db8::1 ' };

    expect(resolveClientIp(address, behindCloudflareAndBff)).toBe('2001:db8::1');
  });

  it('recognises an IPv4 Cloudflare peer seen through a dual-stack socket', () => {
    const address = { ...viaCloudflare, peer: '::ffff:172.70.1.1' };

    expect(resolveClientIp(address, behindCloudflareAndBff)).toBe('198.51.100.7');
  });

  /** `ip` is what Express's X-Forwarded-For walk gives for each chain. */
  it.each<[string, ClientAddress, ClientIpTrust, string]>([
    [
      'browser -> Cloudflare -> API: CF-Connecting-IP',
      { ip: '172.70.1.1', peer: '172.70.1.1', cfConnectingIp: '198.51.100.7' },
      behindCloudflareAndBff,
      '198.51.100.7',
    ],
    [
      'browser -> Cloudflare -> BFF -> API: X-Forwarded-For, the peer is the BFF',
      { ip: '198.51.100.7', peer: '10.0.0.5', cfConnectingIp: '198.51.100.7' },
      behindCloudflareAndBff,
      '198.51.100.7',
    ],
    [
      'browser -> BFF -> Cloudflare -> API: X-Forwarded-For, CF-Connecting-IP names the BFF',
      { ip: '198.51.100.7', peer: '172.70.1.1', cfConnectingIp: '10.0.0.5' },
      behindCloudflareAndBff,
      '198.51.100.7',
    ],
    [
      'browser -> BFF -> Cloudflare -> API, CF-Connecting-IP naming a Cloudflare address',
      { ip: '198.51.100.7', peer: '172.70.1.1', cfConnectingIp: '172.71.0.9' },
      behindCloudflareAndBff,
      '198.51.100.7',
    ],
    [
      'browser -> BFF -> API: X-Forwarded-For, CF-Connecting-IP ignored',
      { ip: '198.51.100.7', peer: '10.0.0.5', cfConnectingIp: '6.6.6.6' },
      bffOnly,
      '198.51.100.7',
    ],
  ])('resolves %s', (_chain, address, trust, visitor) => {
    expect(resolveClientIp(address, trust)).toBe(visitor);
  });

  it.each<[string, Partial<ClientAddress>, ClientIpTrust]>([
    ['the deployment does not trust Cloudflare', {}, bffOnly],
    ['the peer is outside the Cloudflare ranges', { peer: '203.0.113.50' }, behindCloudflareAndBff],
    ['the peer is unknown', { peer: undefined }, behindCloudflareAndBff],
    [
      'the header is not an IP address',
      { cfConnectingIp: 'evil, 10.0.0.1' },
      behindCloudflareAndBff,
    ],
    [
      'the header is repeated',
      { cfConnectingIp: ['198.51.100.7', '10.0.0.1'] },
      behindCloudflareAndBff,
    ],
    ['the header is missing', { cfConnectingIp: undefined }, behindCloudflareAndBff],
  ])('keeps req.ip when %s', (_label, overrides, trust) => {
    const address = { ...viaCloudflare, ip: '203.0.113.50', ...overrides };

    expect(resolveClientIp(address, trust)).toBe('203.0.113.50');
  });
});
