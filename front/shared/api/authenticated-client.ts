import 'server-only';
import { getLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ApiResult } from '@/shared/api/api-result';
import { readClientIp } from '@/shared/api/client-ip/client-ip';
import { createApiClient, type ApiClient } from '@/shared/api/client';
import { toApiResult, type FetchOutcome } from '@/shared/api/to-api-result';
import { getSession } from '@/shared/session/session';

/**
 * Calls the API as the signed-in user. When the API refuses the token (401: expired, revoked,
 * secret rotated), the session-expired handler clears the cookies and sends the person to sign-in.
 */
export const callApiAsUser = async <T>(
  call: (api: ApiClient) => Promise<FetchOutcome<T>>,
): Promise<ApiResult<T>> => {
  const locale = await getLocale();
  const session = await getSession();
  if (session === undefined) {
    redirect(`/${locale}/session-expired`);
  }
  const clientIp = readClientIp(await headers());
  const api = createApiClient({
    accessToken: session.accessToken,
    ...(clientIp === undefined ? {} : { clientIp }),
  });
  const result = await toApiResult(() => call(api));
  if (!result.ok && result.problem.status === 401) {
    redirect(`/${locale}/session-expired`);
  }
  return result;
};
