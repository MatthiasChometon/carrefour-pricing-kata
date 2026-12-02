import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { securityHeaders } from './security/security-headers';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: () =>
    Promise.resolve([
      {
        source: '/:path*',
        headers: securityHeaders({ isProduction: process.env.NODE_ENV === 'production' }),
      },
    ]),
};

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN ?? '';
const uploadSourceMaps = sentryAuthToken !== '';

// Source maps reach Sentry only with an auth token, and never stay in the served output.
export default withSentryConfig(withNextIntl(nextConfig), {
  ...(uploadSourceMaps
    ? {
        authToken: sentryAuthToken,
        org: process.env.SENTRY_ORG ?? '',
        project: process.env.SENTRY_PROJECT ?? '',
      }
    : {}),
  silent: process.env.CI === undefined,
  telemetry: false,
  sourcemaps: { disable: !uploadSourceMaps, deleteSourcemapsAfterUpload: true },
});
