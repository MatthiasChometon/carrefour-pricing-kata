import type { Quote } from '../../quote.type';
import type { SimulationFieldErrors } from '../validation/simulation-form';

/** Why a simulation got no price, each with one translated message (Simulator.errors). */
export type SimulationError =
  | 'invalid'
  | 'unknownProducts'
  | 'unknownSegment'
  | 'rateLimited'
  | 'forbidden'
  | 'unavailable'
  | 'rejected';

/** What the simulate Server Action hands back; `attempt` counts the submissions. */
export type SimulationState =
  | { status: 'idle'; attempt: number }
  | { status: 'priced'; attempt: number; quote: Quote }
  | {
      status: 'refused';
      attempt: number;
      error: SimulationError;
      fieldErrors: SimulationFieldErrors;
      detail?: string;
      reference?: string;
    };

export const INITIAL_SIMULATION_STATE: SimulationState = { status: 'idle', attempt: 0 };
