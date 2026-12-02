import { createIpRangeMatcher } from './create-ip-range-matcher.ts';
import type { IsTrustedPeer } from './is-trusted-peer.type.ts';

export type TrustProxyOptions = {
  readonly trustProxy: number;
  readonly trustedProxyRanges: readonly string[];
};

/**
 * Express `trust proxy`. With proxy ranges (the BFF's, Cloudflare's or both), a function trusting
 * exactly those addresses: Express walks X-Forwarded-For from the socket and stops at the first
 * address outside them, so a direct client cannot forge its IP. Without ranges, the hop count
 * (`0` ignores X-Forwarded-For).
 */
export const buildTrustProxy = (
  { trustProxy, trustedProxyRanges }: TrustProxyOptions,
  isCloudflarePeer: IsTrustedPeer | undefined,
): number | IsTrustedPeer => {
  if (isCloudflarePeer === undefined && trustedProxyRanges.length === 0) {
    return trustProxy;
  }
  const isTrustedProxy = createIpRangeMatcher(trustedProxyRanges);
  return (address) => isTrustedProxy(address) || isCloudflarePeer?.(address) === true;
};
