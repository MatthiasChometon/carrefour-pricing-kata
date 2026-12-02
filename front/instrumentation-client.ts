type RouterTransitionStart = (href: string, navigationType: string) => void;

let captureRouterTransitionStart: RouterTransitionStart | undefined;

// Off unless a public DSN is configured; read straight from process.env so Next.js inlines it and
// neither the SDK nor the env schema (zod) lands in the first-load bundle. No replay, no personal data.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn !== undefined && dsn !== '') {
  const [Sentry, { NO_PERSONAL_DATA }] = await Promise.all([
    import('@sentry/nextjs'),
    import('@/shared/monitoring/no-personal-data'),
  ]);
  Sentry.init({ dsn, dataCollection: NO_PERSONAL_DATA, tracesSampleRate: 0.1 });
  captureRouterTransitionStart = Sentry.captureRouterTransitionStart;
}

/** Traces client-side navigations once Sentry is loaded (a no-op while it is off). */
export const onRouterTransitionStart: RouterTransitionStart = (href, navigationType) => {
  captureRouterTransitionStart?.(href, navigationType);
};
