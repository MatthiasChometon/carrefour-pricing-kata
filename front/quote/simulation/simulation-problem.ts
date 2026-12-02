import { BFF_PROBLEM_CODES, type Problem } from '@/shared/api/problem';
import type { SimulationError } from './simulation-state';

const BY_CODE: Readonly<Record<string, SimulationError>> = {
  unknown_products: 'unknownProducts',
  unknown_segment: 'unknownSegment',
  [BFF_PROBLEM_CODES.unreachable]: 'unavailable',
};

const BY_STATUS: Readonly<Record<number, SimulationError>> = {
  400: 'invalid',
  403: 'forbidden',
  429: 'rateLimited',
  502: 'unavailable',
  503: 'unavailable',
  504: 'unavailable',
};

/** The message a refused quote shows: its code first, then its status, else the API's words. */
export const simulationProblemToError = (problem: Problem): SimulationError =>
  (problem.code === undefined ? undefined : BY_CODE[problem.code]) ??
  BY_STATUS[problem.status] ??
  'rejected';
