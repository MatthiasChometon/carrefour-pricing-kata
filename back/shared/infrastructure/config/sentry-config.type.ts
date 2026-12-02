/** Sentry error reporting: off unless a DSN is configured. */
export type SentryConfig =
  | {
      readonly enabled: true;
      readonly dsn: string;
      readonly environment: string;
      readonly release: string | undefined;
      readonly tracesSampleRate: number;
    }
  | { readonly enabled: false };
