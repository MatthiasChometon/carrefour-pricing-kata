import { parseEnvironment } from '../../../shared/infrastructure/config/loading/parse-environment.ts';
import { AuthConfig } from './auth-config.ts';
import { authEnvironmentSchema } from './auth-environment.schema.ts';

export const loadAuthConfig = (environment: NodeJS.ProcessEnv): AuthConfig => {
  const env = parseEnvironment(authEnvironmentSchema, environment);
  return new AuthConfig({
    jwt: { secret: env.JWT_SECRET, ttlSeconds: env.JWT_TTL },
    captcha:
      env.TURNSTILE_ENABLED && env.TURNSTILE_SECRET_KEY !== undefined
        ? {
            enabled: true,
            secretKey: env.TURNSTILE_SECRET_KEY,
            expectedHostnames: env.TURNSTILE_EXPECTED_HOSTNAMES,
          }
        : { enabled: false },
  });
};
