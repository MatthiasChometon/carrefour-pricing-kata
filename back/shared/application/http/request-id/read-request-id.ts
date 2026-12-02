import type { IncomingMessage } from 'node:http';
import { REQUEST_ID_HEADER } from './request-id.constants.ts';
import { resolveRequestId } from './resolve-request-id.ts';

/** The id pino-http assigned to the request, so a problem and its log line share it. */
export const readRequestId = (request: IncomingMessage): string =>
  typeof request.id === 'string'
    ? request.id
    : resolveRequestId(request.headers[REQUEST_ID_HEADER]);
