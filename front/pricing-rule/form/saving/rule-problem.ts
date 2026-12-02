import { BFF_PROBLEM_CODES, type Problem } from '@/shared/api/problem';
import type { RuleField, RuleFieldError, RuleFieldErrors } from '../values/rule-form.schema';

/** Why a whole save was refused, each with one translated message (RuleForm.formErrors). */
export type RuleFormError =
  | 'invalid'
  | 'conflict'
  | 'frozen'
  | 'archived'
  | 'forbidden'
  | 'notFound'
  | 'rejected'
  | 'unavailable';

export type RuleProblem = {
  fieldErrors: RuleFieldErrors;
  formError: RuleFormError;
  /** The API's own words, for the answers no field or known code explains. */
  detail?: string;
  /** The correlation id, for support. */
  reference?: string;
};

/** Business violations (422) of the API, onto the field and message the form schema uses. */
const VIOLATIONS: Record<string, [RuleField, RuleFieldError]> = {
  name_blank: ['name', 'nameBlank'],
  name_too_long: ['name', 'nameTooLong'],
  description_too_long: ['description', 'descriptionTooLong'],
  percentage_out_of_range: ['percentageOff', 'percentageOutOfRange'],
  percentage_too_precise: ['percentageOff', 'percentageTooPrecise'],
  amount_not_positive: ['amountOff', 'amountNotPositive'],
  quantity_below_one: ['buyQuantity', 'quantityBelowOne'],
  single_target: ['productId', 'targetInvalid'],
  period_reversed: ['validUntil', 'periodReversed'],
  validity_end_past: ['validUntil', 'validityEndPast'],
  priority_out_of_range: ['priority', 'priorityOutOfRange'],
  window_weekday_invalid: ['windows', 'windowWeekdayInvalid'],
  window_time_invalid: ['windows', 'windowTimeInvalid'],
  window_reversed: ['windows', 'windowReversed'],
  windows_overlap: ['windows', 'windowsOverlap'],
  unknown_segment: ['segmentCode', 'segmentUnknown'],
  unknown_product: ['productId', 'productUnknown'],
  unknown_category: ['categoryId', 'categoryUnknown'],
};

/** Request fields (400) of the API's DTOs, onto the form field that holds them. */
const REQUEST_FIELDS: Record<string, RuleField> = {
  name: 'name',
  description: 'description',
  percentageOff: 'percentageOff',
  amountOffCents: 'amountOff',
  buyQuantity: 'buyQuantity',
  getQuantity: 'getQuantity',
  productId: 'productId',
  categoryId: 'categoryId',
  segmentCode: 'segmentCode',
  validFrom: 'validFrom',
  validUntil: 'validUntil',
  priority: 'priority',
  timeWindows: 'windows',
};

const FORM_ERRORS: Record<string, RuleFormError> = {
  stale_version: 'conflict',
  pricing_rule_frozen: 'frozen',
  archived_rule_immutable: 'archived',
  pricing_rule_not_found: 'notFound',
  [BFF_PROBLEM_CODES.unreachable]: 'unavailable',
  [BFF_PROBLEM_CODES.unexpectedBody]: 'unavailable',
};

const requestFieldErrors = (problem: Problem): RuleFieldErrors => {
  const errors: RuleFieldErrors = {};
  for (const { field } of problem.errors ?? []) {
    const formField = REQUEST_FIELDS[field.split('.')[0] ?? ''];
    if (formField !== undefined) {
      errors[formField] ??= 'invalidValue';
    }
  }
  return errors;
};

const formErrorOf = (problem: Problem): RuleFormError => {
  const known = problem.code === undefined ? undefined : FORM_ERRORS[problem.code];
  if (known !== undefined) {
    return known;
  }
  if (problem.status === 403) {
    return 'forbidden';
  }
  if (problem.status === 404) {
    return 'notFound';
  }
  return problem.status >= 500 ? 'unavailable' : 'rejected';
};

const withReference = (outcome: RuleProblem, problem: Problem): RuleProblem =>
  problem.correlationId === undefined ? outcome : { ...outcome, reference: problem.correlationId };

/**
 * Puts the API's refusal where the person can act on it: a violation next to its field, a stale
 * version as a conflict to reload, anything else as a message over the form.
 */
export const ruleProblemToFormErrors = (problem: Problem): RuleProblem => {
  const violation = problem.code === undefined ? undefined : VIOLATIONS[problem.code];
  if (violation !== undefined) {
    const [field, error] = violation;
    return withReference({ fieldErrors: { [field]: error }, formError: 'invalid' }, problem);
  }
  const fieldErrors = requestFieldErrors(problem);
  if (Object.keys(fieldErrors).length > 0) {
    return withReference({ fieldErrors, formError: 'invalid' }, problem);
  }
  const formError = formErrorOf(problem);
  const outcome: RuleProblem =
    formError === 'rejected'
      ? { fieldErrors, formError, detail: problem.detail }
      : { fieldErrors, formError };
  return withReference(outcome, problem);
};
