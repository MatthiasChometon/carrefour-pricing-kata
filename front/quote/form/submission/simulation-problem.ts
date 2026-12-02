import type { Problem } from '@/shared/api/problem';
import { byProblemCode, type ProblemCode } from '@/shared/api/problem-code';
import type { SimulationError } from './simulation-state';

export const SIMULATION_ERROR_BY_CODE = {
  unknown_products: 'unknownProducts',
  unknown_segment: 'unknownSegment',
  api_unreachable: 'unavailable',
  unexpected_api_response: 'unavailable',
} as const satisfies Partial<Record<ProblemCode, SimulationError>>;

const BY_STATUS: Readonly<Record<number, SimulationError>> = {
  400: 'invalid',
  403: 'forbidden',
  429: 'rateLimited',
  502: 'unavailable',
  503: 'unavailable',
  504: 'unavailable',
};

/** The message a refused quote shows: its code first, then its status, else a generic refusal. */
export const simulationProblemToError = (problem: Problem): SimulationError =>
  byProblemCode<SimulationError>(SIMULATION_ERROR_BY_CODE, problem) ??
  BY_STATUS[problem.status] ??
  'rejected';
