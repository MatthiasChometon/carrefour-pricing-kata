import { z } from 'zod';
import { booleanFlag } from './boolean-flag';
import { EnvError } from './env-error';
import { isProductionRuntime } from './production-runtime';
import { withoutEmptyValues } from './without-empty-values';

const LOCAL_API_BASE_URL = 'http://localhost:4010';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Base URL of the Pricing API, reached from the Next.js server only. Required in production. */
  API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  /**
   * Secret the API signs its tokens with (same value): the BFF verifies every session token
   * before trusting its claims.
   */
  JWT_SECRET: z.string().min(32),
  /**
   * Sends the Turnstile token to POST /auth/token as `captchaToken`. Off until the API accepts the
   * field (it rejects unknown body fields with a 400); required in production.
   */
  CAPTCHA_ENABLED: booleanFlag(false),
  /**
   * Reverse proxies in front of the BFF that append to X-Forwarded-For. 0: the client talks to
   * Next.js directly, so any X-Forwarded-For it sends is a lie and the socket address is used.
   */
  TRUSTED_PROXY_HOPS: z
    .string()
    .regex(/^\d{1,2}$/, 'Expected a whole number of hops')
    .default('0')
    .transform(Number),
  SENTRY_DSN: z.url().optional(),
  SENTRY_ENVIRONMENT: z.string().min(1).optional(),
});

type ParsedServerEnv = z.infer<typeof serverEnvSchema>;

export type ServerEnv = Omit<ParsedServerEnv, 'API_BASE_URL'> & { API_BASE_URL: string };

const productionIssues = (env: ParsedServerEnv): z.core.$ZodIssue[] => {
  const issues: z.core.$ZodIssue[] = [];
  if (env.API_BASE_URL === undefined) {
    issues.push({
      code: 'custom',
      path: ['API_BASE_URL'],
      message: 'Required in production',
      input: undefined,
    });
  }
  if (!env.CAPTCHA_ENABLED) {
    issues.push({
      code: 'custom',
      path: ['CAPTCHA_ENABLED'],
      message: 'Must be true in production',
      input: false,
    });
  }
  return issues;
};

export const parseServerEnv = (source: Record<string, string | undefined>): ServerEnv => {
  const result = serverEnvSchema.safeParse(withoutEmptyValues(source));
  if (!result.success) {
    throw new EnvError('server', result.error.issues);
  }
  const issues = isProductionRuntime(source) ? productionIssues(result.data) : [];
  if (issues.length > 0) {
    throw new EnvError('server', issues);
  }
  return { ...result.data, API_BASE_URL: result.data.API_BASE_URL ?? LOCAL_API_BASE_URL };
};
