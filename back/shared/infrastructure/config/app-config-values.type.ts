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
  /** Number of reverse proxies (the BFF) whose X-Forwarded-For is trusted for the client IP. */
  readonly trustProxy: number;
  /**
   * Behind Cloudflare: its IP ranges, the only peers trusted as proxies and allowed to name the
   * visitor in CF-Connecting-IP. `undefined` when the API is not behind Cloudflare.
   */
  readonly cloudflareIpRanges: readonly string[] | undefined;
  readonly jwt: { readonly secret: string; readonly ttlSeconds: number };
  readonly corsOrigins: readonly string[];
  readonly logLevel: LogLevel;
  readonly swaggerEnabled: boolean;
  /** Cloudflare Turnstile check on POST /auth/token. */
  readonly captcha: CaptchaConfig;
  readonly sentry: SentryConfig;
};
