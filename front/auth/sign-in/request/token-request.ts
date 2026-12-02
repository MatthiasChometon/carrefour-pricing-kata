import type { components } from '@/shared/api/schema';
import type { SignInInput } from '../sign-in.schema';

/** Body of POST /auth/token: the credentials and the Turnstile token the API verifies. */
export type TokenRequest = components['schemas']['TokenRequestDto'];

export const toTokenRequest = (input: SignInInput): TokenRequest => ({
  email: input.email,
  password: input.password,
  captchaToken: input.captchaToken,
});
