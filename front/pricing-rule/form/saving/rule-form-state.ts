import type { RuleFieldErrors } from '../values/rule-form.schema';
import type { RuleFormValues } from '../values/rule-form-values';
import type { RuleFormError } from './rule-problem';

/**
 * What the save Server Action hands back to the form. A refusal carries the typed values back, so
 * the form shows them again, and counts the attempts, so each refusal remounts the fields.
 */
export type RuleFormState =
  | { status: 'idle'; attempt: number }
  | { status: 'saved'; attempt: number; ruleId: number }
  | {
      status: 'refused';
      attempt: number;
      values: RuleFormValues;
      fieldErrors: RuleFieldErrors;
      formError: RuleFormError;
      detail?: string;
      reference?: string;
    };

export const INITIAL_RULE_FORM_STATE: RuleFormState = { status: 'idle', attempt: 0 };
