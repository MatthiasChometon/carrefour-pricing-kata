import { isIP } from 'node:net';
import type { Cidr } from './cidr.type.ts';

const MAX_PREFIX = { ipv4: 32, ipv6: 128 } as const;

/** Reads `address/prefix` (IPv4 or IPv6); anything else is `undefined`. */
export const parseCidr = (text: string): Cidr | undefined => {
  const [address = '', prefixText, ...rest] = text.trim().split('/');
  if (prefixText === undefined || rest.length > 0 || !/^\d{1,3}$/.test(prefixText)) {
    return undefined;
  }
  const version = isIP(address);
  if (version === 0) {
    return undefined;
  }
  const family = version === 4 ? 'ipv4' : 'ipv6';
  const prefix = Number(prefixText);
  return prefix <= MAX_PREFIX[family] ? { address, prefix, family } : undefined;
};
