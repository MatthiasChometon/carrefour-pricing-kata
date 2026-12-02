import 'server-only';
import { parseServerEnv } from './server-env.schema';

/** Server settings, validated once when the module loads (instrumentation imports it at startup). */
export const serverEnv = parseServerEnv(process.env);
