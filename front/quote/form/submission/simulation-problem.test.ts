import { describe, expect, it } from 'vitest';
import { unreachableProblem, type Problem } from '@/shared/api/problem';
import { simulationProblemToError } from './simulation-problem';
import type { SimulationError } from './simulation-state';

const problem = (status: number, code?: string): Problem => ({
  status,
  title: 'Refused',
  detail: 'Refused.',
  ...(code === undefined ? {} : { code }),
});

describe('simulationProblemToError', () => {
  it.each<[string, Problem, SimulationError]>([
    ['unknown products', problem(422, 'unknown_products'), 'unknownProducts'],
    ['an unknown segment', problem(422, 'unknown_segment'), 'unknownSegment'],
    ['a malformed basket', problem(400), 'invalid'],
    ['a forbidden role', problem(403), 'forbidden'],
    ['too many requests', problem(429), 'rateLimited'],
    ['an unreachable API', unreachableProblem(), 'unavailable'],
    ['an unexpected API answer', problem(200, 'unexpected_api_response'), 'unavailable'],
    ['any other refusal', problem(422, 'something_new'), 'rejected'],
  ])('maps %s', (_case, refused, expected) => {
    expect(simulationProblemToError(refused)).toBe(expected);
  });
});
