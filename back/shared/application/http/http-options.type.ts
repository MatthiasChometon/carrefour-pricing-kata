/** The slice of the configuration the HTTP edge needs; the validated config satisfies it. */
export type HttpOptions = {
  readonly corsOrigins: readonly string[];
  readonly trustProxy: number;
  readonly trustedProxyRanges: readonly string[];
  readonly cloudflareIpRanges: readonly string[] | undefined;
  readonly swaggerEnabled: boolean;
};
