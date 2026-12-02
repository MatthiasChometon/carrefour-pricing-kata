import type { components } from '@/shared/api/schema';
import type { SignInInput } from './sign-in.schema';

/** Body of POST /auth/token: the API checks the Turnstile token before the credentials. */
export type TokenRequest = components['schemas']['TokenRequestDto'];

/**
 * The API requires `captchaToken` on every sign-in, so it is always sent. CAPTCHA_ENABLED only
 * decides whether the BFF refuses an empty token itself, before calling the API.
 */
export const toTokenRequest = (input: SignInInput): TokenRequest => ({
  email: input.email,
  password: input.password,
  captchaToken: input.captchaToken,
});
