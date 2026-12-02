import type { IsTrustedPeer } from './is-trusted-peer.type.ts';

/** Which addresses the API trusts when it resolves a visitor's IP. */
export type ClientIpTrust = {
  /** Cloudflare's ranges, when the deployment trusts CF-Connecting-IP. */
  readonly isCloudflarePeer: IsTrustedPeer | undefined;
  /** Every trusted proxy (Cloudflare's ranges and the BFF's); `undefined` without ranges. */
  readonly isTrustedProxy: IsTrustedPeer | undefined;
};
