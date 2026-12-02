import { useActionState, useState } from 'react';

/** Errors found in the browser before sending, tied to the attempt they were found after. */
type BrowserCheck<Errors> = { afterAttempt: number; errors: Errors };

export type CheckedFormAction<State, Errors> = {
  state: Awaited<State>;
  formAction: (form: FormData) => void;
  pending: boolean;
  /** The errors of the last browser check, until the next attempt reaches the server. */
  browserErrors: Errors | undefined;
  /** Runs the browser check; a failed check stops the submission. */
  onSubmit: (event: React.SubmitEvent<HTMLFormElement>) => void;
};

/**
 * A Server Action form that runs the same check in the browser before sending. `check` answers
 * the errors of the posted form, or undefined when it may go. The server checks again anyway: a
 * Server Action can be called without its form.
 */
export const useCheckedFormAction = <State extends { attempt: number }, Errors>(
  action: (previous: Awaited<State>, form: FormData) => Promise<State>,
  initialState: Awaited<State>,
  check: (form: FormData) => Errors | undefined,
): CheckedFormAction<State, Errors> => {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [browserCheck, setBrowserCheck] = useState<BrowserCheck<Errors> | undefined>(undefined);
  return {
    state,
    formAction,
    pending,
    browserErrors: browserCheck?.afterAttempt === state.attempt ? browserCheck.errors : undefined,
    onSubmit: (event) => {
      const errors = check(new FormData(event.currentTarget));
      if (errors !== undefined) {
        event.preventDefault();
      }
      setBrowserCheck(errors === undefined ? undefined : { afterAttempt: state.attempt, errors });
    },
  };
};
