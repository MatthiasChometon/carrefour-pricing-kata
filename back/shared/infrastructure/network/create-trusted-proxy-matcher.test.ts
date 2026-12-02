import { describe, expect, it } from 'vitest';
import { createIpRangeMatcher } from './create-ip-range-matcher.ts';
import { createTrustedProxyMatcher } from './create-trusted-proxy-matcher.ts';
import type { IsTrustedPeer } from '../../application/http/client-ip/trusted-proxies/is-trusted-peer.type.ts';

const isCloudflarePeer = createIpRangeMatcher(['172.64.0.0/13']);

const defined = (matcher: IsTrustedPeer | undefined): IsTrustedPeer => {
  if (matcher === undefined) {
    throw new Error('expected a matcher');
  }
  return matcher;
};

describe('createTrustedProxyMatcher', () => {
  it('leaves the hop count in charge when no proxy range is configured', () => {
    expect(createTrustedProxyMatcher([], undefined)).toBeUndefined();
  });

  it("trusts the BFF's ranges and Cloudflare's, nothing else", () => {
    const isTrustedProxy = defined(createTrustedProxyMatcher(['10.0.0.0/8'], isCloudflarePeer));

    expect(isTrustedProxy('10.1.2.3')).toBe(true);
    expect(isTrustedProxy('172.70.1.1')).toBe(true);
    expect(isTrustedProxy('203.0.113.7')).toBe(false);
  });

  it('trusts only the BFF when the API is not behind Cloudflare', () => {
    const isTrustedProxy = defined(createTrustedProxyMatcher(['10.0.0.0/8'], undefined));

    expect(isTrustedProxy('10.1.2.3')).toBe(true);
    expect(isTrustedProxy('172.70.1.1')).toBe(false);
  });

  it('trusts only Cloudflare without BFF ranges', () => {
    const isTrustedProxy = defined(createTrustedProxyMatcher([], isCloudflarePeer));

    expect(isTrustedProxy('172.70.1.1')).toBe(true);
    expect(isTrustedProxy('10.1.2.3')).toBe(false);
  });
});
