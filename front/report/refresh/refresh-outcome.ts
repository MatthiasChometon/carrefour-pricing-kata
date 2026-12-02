import { BFF_PROBLEM_CODES, type Problem } from '@/shared/api/problem';

export type RefreshError = 'forbidden' | 'rateLimited' | 'unavailable' | 'failed';

export type RefreshOutcome = { ok: true } | { ok: false; error: RefreshError };

/** Why the API refused a refresh (Reports.refresh.errors). */
export const refreshError = (problem: Problem): RefreshError => {
  if (problem.code === BFF_PROBLEM_CODES.unreachable || problem.status >= 500) {
    return 'unavailable';
  }
  if (problem.status === 403) {
    return 'forbidden';
  }
  return problem.status === 429 ? 'rateLimited' : 'failed';
};
