import { z } from 'zod';
import { booleanFlag } from './boolean-flag';
import { EnvError } from './env-error';
import { withoutEmptyValues } from './without-empty-values';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Base URL of the Pricing API, reached from the Next.js server only. */
  API_BASE_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:4010'),
  /**
   * Sends the Turnstile token to POST /auth/token as `captchaToken`. Off until the API accepts the
   * field: it rejects unknown body fields with a 400.
   */
  CAPTCHA_ENABLED: booleanFlag(false),
  SENTRY_DSN: z.url().optional(),
  SENTRY_ENVIRONMENT: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export const parseServerEnv = (source: Record<string, string | undefined>): ServerEnv => {
  const result = serverEnvSchema.safeParse(withoutEmptyValues(source));
  if (!result.success) {
    throw new EnvError('server', result.error.issues);
  }
  return result.data;
};
