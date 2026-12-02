import { isIP } from 'node:net';
import type { ClientAddress } from './client-address.type.ts';
import type { IsTrustedPeer } from './is-trusted-peer.type.ts';

/**
 * The visitor's address. CF-Connecting-IP is taken only when the deployment trusts Cloudflare
 * AND the TCP peer of this request lies inside Cloudflare's ranges: a client reaching the API
 * directly cannot pick its own address with the header, whatever X-Forwarded-For says. Anything
 * that is not a single IP address falls back to `req.ip`.
 */
export const resolveClientIp = (
  { ip, peer, cfConnectingIp }: ClientAddress,
  isCloudflarePeer: IsTrustedPeer | undefined,
): string | undefined => {
  if (isCloudflarePeer === undefined || !isCloudflarePeer(peer)) {
    return ip;
  }
  if (typeof cfConnectingIp !== 'string') {
    return ip;
  }
  const candidate = cfConnectingIp.trim();
  return isIP(candidate) === 0 ? ip : candidate;
};
