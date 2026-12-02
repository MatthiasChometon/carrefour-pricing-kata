/** Why a sign-in attempt failed, as the form explains it (one translated message each). */
export type SignInError =
  'invalidCredentials' | 'tooManyAttempts' | 'invalidInput' | 'captchaRequired' | 'unavailable';

/** What the sign-in Server Action hands back to the form; success redirects instead. */
export type SignInState =
  { status: 'idle' } | { status: 'error'; error: SignInError; email: string };

export const INITIAL_SIGN_IN_STATE: SignInState = { status: 'idle' };

/** Errors caused by what was typed in the fields: only these mark the fields invalid. */
const FIELD_ERRORS: readonly SignInError[] = ['invalidCredentials', 'invalidInput'];

export const isFieldError = (error: SignInError): boolean => FIELD_ERRORS.includes(error);
