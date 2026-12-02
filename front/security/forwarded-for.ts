import { trustedClientIp } from '@/shared/api/client-ip/trusted-client-ip';

/**
 * Rewrites the request's client-address headers before the app sees them: X-Forwarded-For keeps
 * only the address our trusted proxies vouch for, X-Real-IP goes. Without a trusted proxy the
 * header is dropped, and Next.js then fills it from the socket of the connection.
 */
export const normalizeForwardedFor = (headers: Headers, trustedHops: number): void => {
  const clientIp = trustedClientIp(headers.get('x-forwarded-for'), trustedHops);
  headers.delete('x-forwarded-for');
  headers.delete('x-real-ip');
  if (clientIp !== undefined) {
    headers.set('x-forwarded-for', clientIp);
  }
};
