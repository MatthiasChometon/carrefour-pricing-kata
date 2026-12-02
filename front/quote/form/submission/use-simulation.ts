import { useEffect, useRef } from 'react';
import {
  useCheckedFormAction,
  type CheckedFormAction,
} from '@/shared/form/use-checked-form-action';
import {
  readSimulationForm,
  validateSimulation,
  type SimulationFieldErrors,
} from '../validation/simulation-form';
import { INITIAL_SIMULATION_STATE, type SimulationState } from './simulation-state';

export type SimulateAction = (
  previous: SimulationState,
  form: FormData,
) => Promise<SimulationState>;

const browserCheck = (form: FormData): SimulationFieldErrors | undefined => {
  const check = validateSimulation(readSimulationForm(form));
  return check.success ? undefined : check.errors;
};

/**
 * The submission of the simulator: the basket checked in the browser, then the Server Action.
 * The focus then moves to the result's heading, or to the first wrong field, or to the alert.
 */
export const useSimulation = (
  action: SimulateAction,
): CheckedFormAction<SimulationState, SimulationFieldErrors> & {
  /** The field errors to show: the browser's, else the server's. */
  errors: SimulationFieldErrors;
  formRef: React.RefObject<HTMLFormElement | null>;
  alertRef: React.RefObject<HTMLDivElement | null>;
  resultHeadingRef: React.RefObject<HTMLHeadingElement | null>;
} => {
  const submit = useCheckedFormAction(action, INITIAL_SIMULATION_STATE, browserCheck);
  const { state, browserErrors } = submit;
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.status === 'priced') {
      resultHeadingRef.current?.focus();
      return;
    }
    if (state.status === 'refused' || browserErrors !== undefined) {
      const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      (invalid ?? alertRef.current)?.focus();
    }
  }, [state, browserErrors]);

  return {
    ...submit,
    errors: browserErrors ?? (state.status === 'refused' ? state.fieldErrors : {}),
    formRef,
    alertRef,
    resultHeadingRef,
  };
};
