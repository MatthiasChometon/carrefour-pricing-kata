import type { NodeOptions } from '@sentry/nestjs';
import { SENSITIVE_HEADERS } from '../sensitive-headers.constants.ts';

/**
 * What the SDK may collect: the strict equivalent of the former `sendDefaultPii: false`. No user
 * or IP, no cookies, no bodies (a login carries a password), no query strings (they may carry an
 * e-mail), no bound SQL parameters, no local variables of stack frames; request headers only
 * without credentials and client IPs.
 */
export const PRIVATE_DATA_COLLECTION: NonNullable<NodeOptions['dataCollection']> = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { deny: [...SENSITIVE_HEADERS] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  graphQL: { document: false, variables: false },
};
