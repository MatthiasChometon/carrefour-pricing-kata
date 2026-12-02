import http, { type RefinedResponse, type ResponseType } from 'k6/http';

import type { EndpointName } from '../budgets.ts';
import { BASE_URL } from './settings.ts';

/**
 * `cleanup` marks the teardown sweep: its requests carry the `teardown` name, so no endpoint
 * threshold and no read/write percentile ever includes them.
 */
export type RequestKind = 'read' | 'write' | 'cleanup';

export type RequestName = EndpointName | 'teardown';

export type Response = RefinedResponse<ResponseType | undefined>;

export type Query = Readonly<Record<string, string | number | undefined>>;

export type Call = {
  readonly name: RequestName;
  readonly kind: RequestKind;
  readonly token?: string;
  /** Statuses that do not count as failed requests; 2xx and 3xx by default (k6's rule). */
  readonly expectedStatuses?: readonly number[];
};

/**
 * Every request is tagged with its endpoint name (one threshold per endpoint, URLs with ids grouped
 * under it) and its kind (read or write, for the breakpoint thresholds).
 */
const paramsOf = ({
  name,
  kind,
  token,
  expectedStatuses,
}: Call): Parameters<typeof http.get>[1] => ({
  headers: {
    'Content-Type': 'application/json',
    ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
  },
  tags: { name, kind },
  ...(expectedStatuses === undefined
    ? {}
    : { responseCallback: http.expectedStatuses(...expectedStatuses) }),
});

/** `?a=1&b=2` from the defined values only. */
const queryOf = (query: Query): string => {
  const pairs = Object.entries(query).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}=${encodeURIComponent(String(value))}`],
  );
  return pairs.length === 0 ? '' : `?${pairs.join('&')}`;
};

/** The JSON body, typed by the caller: k6 parses it into an untyped JSON value. */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- a typed cast, on purpose
export const bodyOf = <T>(response: Response): T => response.json() as unknown as T;

export const get = (path: string, call: Call, query: Query = {}): Response =>
  http.get(`${BASE_URL}${path}${queryOf(query)}`, paramsOf(call));

export const post = (path: string, body: unknown, call: Call): Response =>
  http.post(`${BASE_URL}${path}`, JSON.stringify(body), paramsOf(call));

export const patch = (path: string, body: unknown, call: Call): Response =>
  http.patch(`${BASE_URL}${path}`, JSON.stringify(body), paramsOf(call));

export const del = (path: string, call: Call): Response =>
  http.del(`${BASE_URL}${path}`, null, paramsOf(call));
