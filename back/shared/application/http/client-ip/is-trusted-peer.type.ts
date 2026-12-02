/** Whether an address lies inside a set of trusted ranges (Cloudflare's, or the BFF's). */
export type IsTrustedPeer = (peer: string | undefined) => boolean;
