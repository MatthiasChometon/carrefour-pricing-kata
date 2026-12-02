import { isIP } from 'node:net';
import type { ClientAddress } from './client-address.type.ts';
import type { ClientIpTrust } from './trusted-proxies/client-ip-trust.type.ts';

/**
 * The visitor's address. CF-Connecting-IP is taken only when the deployment trusts Cloudflare,
 * the TCP peer of this request lies inside Cloudflare's ranges, and the header names someone
 * outside every trusted range. When it names a trusted proxy (the BFF sits between the browser
 * and Cloudflare), the visitor is further left in X-Forwarded-For, which `req.ip` already walked.
 * A direct client cannot pick its own address with the header, and anything that is not a single
 * IP address falls back to `req.ip`.
 */
export const resolveClientIp = (
  { ip, peer, cfConnectingIp }: ClientAddress,
  { isCloudflarePeer, isTrustedProxy }: ClientIpTrust,
): string | undefined => {
  if (isCloudflarePeer === undefined || !isCloudflarePeer(peer)) {
    return ip;
  }
  if (typeof cfConnectingIp !== 'string') {
    return ip;
  }
  const candidate = cfConnectingIp.trim();
  if (isIP(candidate) === 0 || isTrustedProxy?.(candidate) === true) {
    return ip;
  }
  return candidate;
};
