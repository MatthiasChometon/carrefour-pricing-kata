'use server';

import { callApiAsUser } from '@/shared/api/authenticated-client';
import type { ApiResult } from '@/shared/api/api-result';
import { formText } from '@/shared/form/form-data';
import { parsePositiveId } from '@/shared/validation/positive-id';
import { isRuleWriter } from '../../access/is-rule-writer';
import type { PricingRule } from '../../data/pricing-rule.type';
import { parseRuleId } from '../../data/rule-id';
import { validateRuleForm, type RuleInput } from '../values/rule-form.schema';
import type { RuleFormState } from './rule-form-state';
import { readRuleForm } from '../values/read-rule-form';
import type { RuleFormValues } from '../values/rule-form-values';
import { ruleProblemToFormErrors } from './rule-problem';
import { toCreateRuleBody, toUpdateRuleBody } from './rule-request';

type EditedRule = { id: number; version: number; status: 'draft' | 'active' };

/** The rule being edited, from the hidden fields: 'new' when there is none, undefined if garbled. */
const readEditedRule = (form: FormData): EditedRule | 'new' | undefined => {
  if (formText(form, 'ruleId') === '') {
    return 'new';
  }
  const id = parseRuleId(formText(form, 'ruleId'));
  const version = parsePositiveId(formText(form, 'version'));
  if (id === undefined || version === undefined) {
    return undefined;
  }
  return { id, version, status: formText(form, 'ruleStatus') === 'active' ? 'active' : 'draft' };
};

const send = (input: RuleInput, edited: EditedRule | 'new'): Promise<ApiResult<PricingRule>> =>
  edited === 'new'
    ? callApiAsUser((api) => api.POST('/pricing-rules', { body: toCreateRuleBody(input) }))
    : callApiAsUser((api) =>
        api.PATCH('/pricing-rules/{id}', {
          params: { path: { id: edited.id } },
          body: toUpdateRuleBody(input, edited),
        }),
      );

const refused = (
  attempt: number,
  values: RuleFormValues,
  outcome: Omit<Extract<RuleFormState, { status: 'refused' }>, 'status' | 'attempt' | 'values'>,
): RuleFormState => ({ status: 'refused', attempt, values, ...outcome });

/**
 * Creates or edits a rule: role re-checked, the same validation as the browser, then the API,
 * whose refusals land on the fields. The version read with the rule guards against lost updates.
 */
export const saveRule = async (previous: RuleFormState, form: FormData): Promise<RuleFormState> => {
  const attempt = previous.attempt + 1;
  const values = readRuleForm(form);
  if (!(await isRuleWriter())) {
    return refused(attempt, values, { fieldErrors: {}, formError: 'forbidden' });
  }
  const validation = validateRuleForm(values);
  if (!validation.success) {
    return refused(attempt, values, { fieldErrors: validation.errors, formError: 'invalid' });
  }
  const edited = readEditedRule(form);
  if (edited === undefined) {
    return refused(attempt, values, { fieldErrors: {}, formError: 'notFound' });
  }
  const result = await send(validation.data, edited);
  if (!result.ok) {
    return refused(attempt, values, ruleProblemToFormErrors(result.problem));
  }
  return { status: 'saved', attempt, ruleId: result.data.id };
};
