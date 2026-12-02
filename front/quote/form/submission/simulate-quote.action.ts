'use server';

import { callApiAsUser } from '@/shared/api/authenticated-client';
import { readSimulationForm, validateSimulation } from '../validation/simulation-form';
import { simulationProblemToError } from './simulation-problem';
import type { SimulationState } from './simulation-state';

/**
 * Prices the basket with the rules in force at the chosen instant. Both roles may simulate: the
 * API checks the role, and a quote changes nothing. The basket is checked again here, since a
 * Server Action can be called without its form.
 */
export const simulateQuote = async (
  previous: SimulationState,
  form: FormData,
): Promise<SimulationState> => {
  const attempt = previous.attempt + 1;
  const check = validateSimulation(readSimulationForm(form));
  if (!check.success) {
    return { status: 'refused', attempt, error: 'invalid', fieldErrors: check.errors };
  }
  const result = await callApiAsUser((api) => api.POST('/quotes', { body: check.request }));
  if (result.ok) {
    return { status: 'priced', attempt, quote: result.data };
  }
  const error = simulationProblemToError(result.problem);
  return {
    status: 'refused',
    attempt,
    error,
    fieldErrors: {},
    ...(error === 'rejected' ? { detail: result.problem.detail } : {}),
    ...(result.problem.correlationId === undefined
      ? {}
      : { reference: result.problem.correlationId }),
  };
};
