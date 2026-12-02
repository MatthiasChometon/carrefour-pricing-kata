import type { ClientIpTrust } from './client-ip/trusted-proxies/client-ip-trust.type.ts';

/** What the HTTP edge needs, built from the configuration by the composition root. */
export type HttpOptions = {
  readonly corsOrigins: readonly string[];
  /** Hop count, used only when no trusted range is configured. */
  readonly trustProxy: number;
  readonly clientIpTrust: ClientIpTrust;
  readonly swaggerEnabled: boolean;
};
