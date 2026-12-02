import type { CaptchaConfig } from './captcha-config.type.ts';
import type { LogLevel } from './log-level.type.ts';
import type { SentryConfig } from './sentry-config.type.ts';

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
  readonly jwt: { readonly secret: string; readonly ttlSeconds: number };
  readonly corsOrigins: readonly string[];
  readonly logLevel: LogLevel;
  readonly swaggerEnabled: boolean;
  /** Global requests per minute per client IP and per route (ADR 0011). */
  readonly rateLimitPerMinute: number;
  /** Where the daily report statistics are exported; null when the export is disabled. */
  readonly bigQueryExport: {
    readonly projectId: string;
    readonly datasetId: string;
    readonly tableId: string;
    readonly location: string;
  } | null;
  /** Cloudflare Turnstile check on POST /auth/token. */
  readonly captcha: CaptchaConfig;
  readonly sentry: SentryConfig;
};
