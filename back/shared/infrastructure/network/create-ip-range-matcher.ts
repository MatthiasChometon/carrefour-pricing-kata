import { BlockList, isIPv4, isIPv6 } from 'node:net';
import type { IsTrustedPeer } from '../../application/http/client-ip/trusted-proxies/is-trusted-peer.type.ts';
import { parseCidr } from './parse-cidr.ts';

const IPV4_MAPPED_PREFIX = '::ffff:';

/** A dual-stack socket reports an IPv4 peer as `::ffff:a.b.c.d`. */
const unmapIpv4 = (address: string): string => {
  const unmapped = address.toLowerCase().startsWith(IPV4_MAPPED_PREFIX)
    ? address.slice(IPV4_MAPPED_PREFIX.length)
    : address;
  return isIPv4(unmapped) ? unmapped : address;
};

/**
 * Tells whether an address falls inside one of the ranges. The configuration validates the
 * ranges; an unreadable one throws here, at startup.
 */
export const createIpRangeMatcher = (ranges: readonly string[]): IsTrustedPeer => {
  const list = new BlockList();
  for (const range of ranges) {
    const cidr = parseCidr(range);
    if (cidr === undefined) {
      throw new Error(`Not an IP range in CIDR notation: ${range}`);
    }
    list.addSubnet(cidr.address, cidr.prefix, cidr.family);
  }
  return (address) => {
    if (address === undefined) {
      return false;
    }
    const candidate = unmapIpv4(address);
    if (isIPv4(candidate)) {
      return list.check(candidate, 'ipv4');
    }
    return isIPv6(candidate) && list.check(candidate, 'ipv6');
  };
};
