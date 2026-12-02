import type * as Sentry from '@sentry/nextjs';

type DataCollection = NonNullable<NonNullable<Parameters<typeof Sentry.init>[0]>['dataCollection']>;

/**
 * Sentry 11's replacement of `sendDefaultPii: false`: no user fields, no cookies (they hold the
 * API token), no headers, no bodies (they hold credentials), no query strings.
 */
export const NO_PERSONAL_DATA: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
};
