import type { Problem } from '@/shared/api/problem';
import { byProblemCode, type ProblemCode } from '@/shared/api/problem-code';
import { commonRuleRefusal } from '../../refusal/common-rule-refusal';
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
  /** The correlation id, for support. */
  reference?: string;
};

/** Business violations (422) of the API, onto the field and message the form schema uses. */
export const RULE_VIOLATION_BY_CODE = {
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
} as const satisfies Partial<Record<ProblemCode, readonly [RuleField, RuleFieldError]>>;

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

/** The codes only a save meets; the shared ones are in `commonRuleRefusal`. */
export const RULE_FORM_ERROR_BY_CODE = {
  pricing_rule_frozen: 'frozen',
  archived_rule_immutable: 'archived',
} as const satisfies Partial<Record<ProblemCode, RuleFormError>>;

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

const formErrorOf = (problem: Problem): RuleFormError =>
  byProblemCode<RuleFormError>(RULE_FORM_ERROR_BY_CODE, problem) ??
  commonRuleRefusal(problem) ??
  'rejected';

const withReference = (outcome: RuleProblem, problem: Problem): RuleProblem =>
  problem.correlationId === undefined ? outcome : { ...outcome, reference: problem.correlationId };

/**
 * Puts the API's refusal where the person can act on it: a violation next to its field, a stale
 * version as a conflict to reload, anything else as a translated message over the form with the
 * reference for support: never the API's own words, which are English and meant for developers.
 */
export const ruleProblemToFormErrors = (problem: Problem): RuleProblem => {
  const violation = byProblemCode<readonly [RuleField, RuleFieldError]>(
    RULE_VIOLATION_BY_CODE,
    problem,
  );
  if (violation !== undefined) {
    const [field, error] = violation;
    return withReference({ fieldErrors: { [field]: error }, formError: 'invalid' }, problem);
  }
  const fieldErrors = requestFieldErrors(problem);
  if (Object.keys(fieldErrors).length > 0) {
    return withReference({ fieldErrors, formError: 'invalid' }, problem);
  }
  return withReference({ fieldErrors, formError: formErrorOf(problem) }, problem);
};
