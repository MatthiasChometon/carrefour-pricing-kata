import type { Problem } from './problem';

/** Outcome of an API call: the typed data, or the problem to show. Never thrown. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: Problem };
