type RouterTransitionStart = (href: string, navigationType: string) => void;

let captureRouterTransitionStart: RouterTransitionStart | undefined;

// Off unless a public DSN is configured; read straight from process.env so Next.js inlines it and
// neither the SDK nor the env schema lands in the first-load bundle. Zod no longer validates this
// DSN here: the server-side env schema still does, and Sentry.init ignores a malformed one.
// The SDK loads in the background: hydration never waits for its chunk. No replay, no personal data.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn !== undefined && dsn !== '') {
  Promise.all([import('@sentry/nextjs'), import('@/shared/monitoring/no-personal-data')])
    .then(([Sentry, { NO_PERSONAL_DATA }]) => {
      Sentry.init({ dsn, dataCollection: NO_PERSONAL_DATA, tracesSampleRate: 0.1 });
      captureRouterTransitionStart = Sentry.captureRouterTransitionStart;
    })
    // A chunk that fails to load (offline, blocked) leaves monitoring off; the app is unaffected.
    .catch((): undefined => undefined);
}

/** Traces client-side navigations once Sentry is loaded (a no-op while it is off). */
export const onRouterTransitionStart: RouterTransitionStart = (href, navigationType) => {
  captureRouterTransitionStart?.(href, navigationType);
};
