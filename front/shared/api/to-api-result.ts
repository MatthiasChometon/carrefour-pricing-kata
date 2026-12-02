import type { ApiResult } from './api-result';
import { toProblem, unreachableProblem } from './problem';

/** What an openapi-fetch call resolves to, reduced to what the mapping needs. */
export type FetchOutcome<T> = { data?: T; error?: unknown; response: Response };

const NO_CONTENT = 204;

/** Runs an openapi-fetch call and turns every outcome, network failure included, into a result. */
export const toApiResult = async <T>(
  call: () => Promise<FetchOutcome<T>>,
): Promise<ApiResult<T>> => {
  let outcome: FetchOutcome<T>;
  try {
    outcome = await call();
  } catch {
    return { ok: false, problem: unreachableProblem() };
  }
  if (outcome.response.ok && outcome.data !== undefined) {
    return { ok: true, data: outcome.data };
  }
  // A 204 has no body by definition: openapi-fetch resolves it to `data: undefined`.
  if (outcome.response.status === NO_CONTENT) {
    return { ok: true, data: undefined as T };
  }
  return { ok: false, problem: toProblem(outcome.response.status, outcome.error) };
};
