import { describe, expect, it } from 'vitest';
import { buildTrustProxy } from './build-trust-proxy.ts';
import { createIpRangeMatcher } from './create-ip-range-matcher.ts';

const isCloudflarePeer = createIpRangeMatcher(['172.64.0.0/13']);

const asFunction = (trust: ReturnType<typeof buildTrustProxy>): ((address: string) => boolean) => {
  if (typeof trust === 'number') {
    throw new Error(`expected a function, got the hop count ${String(trust)}`);
  }
  return trust;
};

describe('buildTrustProxy', () => {
  it('keeps the hop count when no proxy range is configured', () => {
    expect(buildTrustProxy({ trustProxy: 2, trustedProxyRanges: [] }, undefined)).toBe(2);
  });

  it("trusts the BFF's ranges and Cloudflare's, nothing else", () => {
    const trust = asFunction(
      buildTrustProxy({ trustProxy: 0, trustedProxyRanges: ['10.0.0.0/8'] }, isCloudflarePeer),
    );

    expect(trust('10.1.2.3')).toBe(true);
    expect(trust('172.70.1.1')).toBe(true);
    expect(trust('203.0.113.7')).toBe(false);
  });

  it('trusts only the BFF when the API is not behind Cloudflare', () => {
    const trust = asFunction(
      buildTrustProxy({ trustProxy: 0, trustedProxyRanges: ['10.0.0.0/8'] }, undefined),
    );

    expect(trust('10.1.2.3')).toBe(true);
    expect(trust('172.70.1.1')).toBe(false);
  });

  it('trusts only Cloudflare without BFF ranges', () => {
    const trust = asFunction(
      buildTrustProxy({ trustProxy: 0, trustedProxyRanges: [] }, isCloudflarePeer),
    );

    expect(trust('172.70.1.1')).toBe(true);
    expect(trust('10.1.2.3')).toBe(false);
  });
});
