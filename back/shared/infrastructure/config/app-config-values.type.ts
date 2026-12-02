import type { LogLevel } from './log-level.type.ts';
import type { SentryConfig } from './sentry-config.type.ts';

/** The technical settings every slice relies on; a slice keeps its own settings (ADR 0024). */
export type AppConfigValues = {
  readonly database: {
    readonly url: string;
    readonly statementTimeoutMs: number;
    readonly queryTimeoutMs: number;
  };
  readonly port: number;
  /**
   * Hop count of reverse proxies whose X-Forwarded-For is trusted; used only when no proxy range
   * is configured (neither trustedProxyRanges nor cloudflareIpRanges).
   */
  readonly trustProxy: number;
  /** CIDRs of the proxies (the BFF) whose X-Forwarded-For is trusted, hop by hop. */
  readonly trustedProxyRanges: readonly string[];
  /**
   * Behind Cloudflare: its IP ranges, the only peers trusted as proxies and allowed to name the
   * visitor in CF-Connecting-IP. `undefined` when the API is not behind Cloudflare.
   */
  readonly cloudflareIpRanges: readonly string[] | undefined;
  readonly corsOrigins: readonly string[];
  readonly logLevel: LogLevel;
  readonly swaggerEnabled: boolean;
  /** Global requests per minute per client IP and per route (ADR 0011). */
  readonly rateLimitPerMinute: number;
  readonly sentry: SentryConfig;
};
