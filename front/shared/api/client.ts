import 'server-only';
import createClient, { type Client } from 'openapi-fetch';
import { serverEnv } from '@/shared/env/server-env/server-env';
import type { paths } from './schema';

export type ApiClient = Client<paths>;

export type ApiCaller = {
  /** Bearer token of the signed-in user, read from the session cookie. */
  accessToken?: string;
  /** Browser address, forwarded so the API rate-limits the person, not the BFF. */
  clientIp?: string;
};

/**
 * Typed client of the Pricing API, for the Next.js server only: the browser never talks to the
 * API and never holds the token (ADR 0008). One client per request, so no caller leaks into another.
 */
export const createApiClient = ({ accessToken, clientIp }: ApiCaller): ApiClient => {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (accessToken !== undefined) {
    headers.authorization = `Bearer ${accessToken}`;
  }
  if (clientIp !== undefined) {
    headers['x-forwarded-for'] = clientIp;
  }
  return createClient<paths>({ baseUrl: serverEnv().API_BASE_URL, headers, cache: 'no-store' });
};
