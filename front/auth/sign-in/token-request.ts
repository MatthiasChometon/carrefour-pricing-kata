import type { components } from '@/shared/api/schema';
import type { SignInInput } from './sign-in.schema';

/** Body of POST /auth/token, plus the Turnstile token once the API checks it (lot LS). */
export type TokenRequest = components['schemas']['TokenRequestDto'] & { captchaToken?: string };

/**
 * The API rejects unknown fields with a 400, so `captchaToken` is only sent once the API accepts
 * it: the `CAPTCHA_ENABLED` flag of the BFF, false until the API's Turnstile check is deployed.
 */
export const toTokenRequest = (input: SignInInput, captchaEnabled: boolean): TokenRequest => ({
  email: input.email,
  password: input.password,
  ...(captchaEnabled ? { captchaToken: input.captchaToken } : {}),
});
