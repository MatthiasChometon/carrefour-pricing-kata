export type Header = { key: string; value: string };

/**
 * Response headers of every route, next to the per-request CSP set by proxy.ts. HSTS only in
 * production, where the site is served over HTTPS.
 */
export const securityHeaders = ({ isProduction }: { isProduction: boolean }): Header[] => [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  ...(isProduction
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
];
