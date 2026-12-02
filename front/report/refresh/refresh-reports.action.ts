'use server';

import { callApiAsUser } from '@/shared/api/authenticated-client';
import { getSession } from '@/shared/session/session';
import { canRefreshReports } from './can-refresh-reports';
import { refreshError, type RefreshOutcome } from './refresh-outcome';

/** Refreshes the daily statistics; refused here already for a role that may not. */
export const refreshReports = async (): Promise<RefreshOutcome> => {
  if (!canRefreshReports((await getSession())?.role)) {
    return { ok: false, error: 'forbidden' };
  }
  const result = await callApiAsUser((api) => api.POST('/reports/refresh'));
  return result.ok ? { ok: true } : { ok: false, error: refreshError(result.problem) };
};
