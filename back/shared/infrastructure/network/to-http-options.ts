import type { HttpOptions } from '../../application/http/http-options.type.ts';
import type { AppConfigValues } from '../config/app-config-values.type.ts';
import { createClientIpTrust } from './create-client-ip-trust.ts';

/** The options of the HTTP edge, read from the validated configuration by each composition root. */
export const toHttpOptions = (values: AppConfigValues): HttpOptions => ({
  corsOrigins: values.corsOrigins,
  trustProxy: values.trustProxy,
  clientIpTrust: createClientIpTrust(values),
  swaggerEnabled: values.swaggerEnabled,
});
