import { describe, expect, it } from 'vitest';
import { unreachableProblem, type Problem } from '@/shared/api/problem';
import { canRefreshReports } from './can-refresh-reports';
import { refreshError, type RefreshError } from './refresh-outcome';

const problem = (status: number): Problem => ({ status, title: 'Refused', detail: 'Refused.' });

describe('refreshError', () => {
  it.each<[string, Problem, RefreshError]>([
    ['a forbidden role', problem(403), 'forbidden'],
    ['a refresh run too soon', problem(429), 'rateLimited'],
    ['an unreachable API', unreachableProblem(), 'unavailable'],
    ['a server failure', problem(503), 'unavailable'],
    ['any other refusal', problem(409), 'failed'],
  ])('maps %s', (_case, refused, expected) => {
    expect(refreshError(refused)).toBe(expected);
  });
});

describe('canRefreshReports', () => {
  it.each([
    ['pricing_manager', true],
    ['data_analyst', false],
    [undefined, false],
  ] as const)('lets %s refresh: %s', (role, allowed) => {
    expect(canRefreshReports(role)).toBe(allowed);
  });
});
