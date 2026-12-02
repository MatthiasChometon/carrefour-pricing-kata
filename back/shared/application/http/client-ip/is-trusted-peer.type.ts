/** Whether a TCP peer is one of Cloudflare's servers, hence allowed to name the visitor. */
export type IsTrustedPeer = (peer: string | undefined) => boolean;
