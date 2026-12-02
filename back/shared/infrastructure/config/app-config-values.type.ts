import type { LogLevel } from './log-level.type.ts';

export type AppConfigValues = {
  readonly database: {
    readonly url: string;
    readonly statementTimeoutMs: number;
    readonly queryTimeoutMs: number;
  };
  readonly port: number;
  /** Number of reverse proxies (the BFF) whose X-Forwarded-For is trusted for the client IP. */
  readonly trustProxy: number;
  readonly jwt: { readonly secret: string; readonly ttlSeconds: number };
  readonly corsOrigins: readonly string[];
  readonly logLevel: LogLevel;
  readonly swaggerEnabled: boolean;
  /** Where the daily report statistics are exported; null when the export is disabled. */
  readonly bigQueryExport: {
    readonly projectId: string;
    readonly datasetId: string;
    readonly tableId: string;
    readonly location: string;
  } | null;
};
