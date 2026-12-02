import 'server-only';
import { parseServerEnv, type ServerEnv } from './server-env.schema';

let cached: ServerEnv | undefined;

/**
 * Server settings, parsed on first use rather than on import so `next build` can load the
 * modules without runtime secrets. instrumentation.ts parses them when the server starts.
 */
export const serverEnv = (): ServerEnv => {
  cached ??= parseServerEnv(process.env);
  return cached;
};
