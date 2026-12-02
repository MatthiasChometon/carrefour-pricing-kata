import { z } from 'zod';

/** Name of the hidden input the Turnstile widget fills with its token. */
export const CAPTCHA_FIELD = 'cf-turnstile-response';

/** The sign-in form, read on the server with the API's own limits (TokenRequestDto). */
export const signInSchema = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
  captchaToken: z.string().default(''),
  next: z.string().default(''),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const readSignInForm = (form: FormData): z.ZodSafeParseResult<SignInInput> =>
  signInSchema.safeParse({
    email: form.get('email') ?? undefined,
    password: form.get('password') ?? undefined,
    captchaToken: form.get(CAPTCHA_FIELD) ?? undefined,
    next: form.get('next') ?? undefined,
  });
