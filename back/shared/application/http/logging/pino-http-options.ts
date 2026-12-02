import type { IncomingMessage, ServerResponse } from 'node:http';
import type { LevelWithSilent } from 'pino';
import type { Options } from 'pino-http';
import { REQUEST_ID_HEADER } from '../request-id/request-id.constants.ts';
import { resolveRequestId } from '../request-id/resolve-request-id.ts';

/**
 * Structured access logs. Requests are serialised to method + path only: no header (so no
 * Authorization token or cookie), no query string, no body.
 */
export const pinoHttpOptions = (level: LevelWithSilent): Options => ({
  level,
  genReqId: (request: IncomingMessage, response: ServerResponse): string => {
    const id = resolveRequestId(request.headers[REQUEST_ID_HEADER]);
    response.setHeader(REQUEST_ID_HEADER, id);
    return id;
  },
  serializers: {
    req: (request: { id: unknown; method: string; url: string }) => ({
      id: request.id,
      method: request.method,
      path: request.url.split('?')[0],
    }),
    res: (response: { statusCode: number }) => ({ statusCode: response.statusCode }),
  },
  customLogLevel: (_request, response, error) => {
    if (error !== undefined || response.statusCode >= 500) {
      return 'error';
    }
    return response.statusCode >= 400 ? 'warn' : 'info';
  },
});
