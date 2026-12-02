import { isIP } from 'node:net';
import type { Cidr } from './cidr.type.ts';

const MAX_PREFIX = { ipv4: 32, ipv6: 128 } as const;

/** Wider than this is a typo or a mistake: no proxy fleet needs to trust a /4 or a ::/0. */
const MIN_PREFIX = { ipv4: 8, ipv6: 16 } as const;

/**
 * Reads `address/prefix` (IPv4 or IPv6) for a trusted proxy range; anything else is `undefined`:
 * a prefix outside /8-/32 (IPv4) or /16-/128 (IPv6), or an IPv6 zone id (`%eth0`).
 */
export const parseCidr = (text: string): Cidr | undefined => {
  const [address = '', prefixText, ...rest] = text.trim().split('/');
  if (prefixText === undefined || rest.length > 0 || !/^\d{1,3}$/.test(prefixText)) {
    return undefined;
  }
  const version = address.includes('%') ? 0 : isIP(address);
  if (version === 0) {
    return undefined;
  }
  const family = version === 4 ? 'ipv4' : 'ipv6';
  const prefix = Number(prefixText);
  return prefix >= MIN_PREFIX[family] && prefix <= MAX_PREFIX[family]
    ? { address, prefix, family }
    : undefined;
};
