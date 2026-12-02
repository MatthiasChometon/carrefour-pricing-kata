import type { ClientIpTrust } from '../../application/http/client-ip/trusted-proxies/client-ip-trust.type.ts';
import type { AppConfigValues } from '../config/app-config-values.type.ts';
import { createIpRangeMatcher } from './create-ip-range-matcher.ts';
import { createTrustedProxyMatcher } from './create-trusted-proxy-matcher.ts';

type TrustedRanges = Pick<AppConfigValues, 'trustedProxyRanges' | 'cloudflareIpRanges'>;

/** Compiles the configured proxy ranges once, at startup, into the matchers the HTTP edge uses. */
export const createClientIpTrust = ({
  trustedProxyRanges,
  cloudflareIpRanges,
}: TrustedRanges): ClientIpTrust => {
  const isCloudflarePeer =
    cloudflareIpRanges === undefined ? undefined : createIpRangeMatcher(cloudflareIpRanges);
  return {
    isCloudflarePeer,
    isTrustedProxy: createTrustedProxyMatcher(trustedProxyRanges, isCloudflarePeer),
  };
};
