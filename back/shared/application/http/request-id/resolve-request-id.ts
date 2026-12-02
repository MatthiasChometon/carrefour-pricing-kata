import { randomUUID } from 'node:crypto';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Keeps the request id set by an upstream proxy or client so one id follows the request across
 * services; anything that could forge log lines (too long, odd characters) is replaced.
 */
export const resolveRequestId = (incoming: string | string[] | undefined): string =>
  typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
