import { createIpRangeMatcher } from './create-ip-range-matcher.ts';
import type { IsTrustedPeer } from '../../application/http/client-ip/trusted-proxies/is-trusted-peer.type.ts';

/**
 * Every proxy the API trusts: the BFF's ranges and, behind Cloudflare, Cloudflare's. Used as
 * Express `trust proxy`, so X-Forwarded-For is walked from the socket and stops at the first
 * address outside them: a direct client cannot forge its IP. `undefined` when no range is
 * configured, leaving the legacy hop count in charge.
 */
export const createTrustedProxyMatcher = (
  trustedProxyRanges: readonly string[],
  isCloudflarePeer: IsTrustedPeer | undefined,
): IsTrustedPeer | undefined => {
  if (isCloudflarePeer === undefined && trustedProxyRanges.length === 0) {
    return undefined;
  }
  const isBffAddress = createIpRangeMatcher(trustedProxyRanges);
  return (address) => isBffAddress(address) || isCloudflarePeer?.(address) === true;
};
