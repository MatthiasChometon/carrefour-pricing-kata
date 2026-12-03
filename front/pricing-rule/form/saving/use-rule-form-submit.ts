import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import {
  useCheckedFormAction,
  type CheckedFormAction,
} from '@/shared/form/use-checked-form-action';
import { useRouter } from '@/shared/i18n/navigation';
import { validateRuleForm, type RuleFieldErrors } from '../values/rule-form.schema';
import { readRuleForm } from '../values/read-rule-form';
import { INITIAL_RULE_FORM_STATE, type RuleFormState } from './rule-form-state';

export type SaveAction = (previous: RuleFormState, form: FormData) => Promise<RuleFormState>;

const browserCheck = (form: FormData): RuleFieldErrors | undefined => {
  const check = validateRuleForm(readRuleForm(form));
  return check.success ? undefined : check.errors;
};

/**
 * The submission of the rule form: the schema in the browser, then the Server Action. A saved
 * rule toasts and opens; after each refused attempt the first wrong field, or the message over
 * the form, takes the focus.
 */
export const useRuleFormSubmit = (
  action: SaveAction,
  created: boolean,
): CheckedFormAction<RuleFormState, RuleFieldErrors> & {
  formRef: React.RefObject<HTMLFormElement | null>;
  alertRef: React.RefObject<HTMLDivElement | null>;
} => {
  const t = useTranslations('Rules.form');
  const router = useRouter();
  const submit = useCheckedFormAction(action, INITIAL_RULE_FORM_STATE, browserCheck);
  const { state, browserErrors } = submit;
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === 'saved') {
      toast.success(created ? t('created') : t('updated'));
      router.push(`/rules/${String(state.ruleId)}`);
      // The rule page prefetched before the save still holds the old name in its tab title.
      router.refresh();
    }
  }, [state, created, router, t]);

  useEffect(() => {
    if (state.status !== 'refused' && browserErrors === undefined) {
      return;
    }
    const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalid ?? alertRef.current)?.focus();
  }, [state, browserErrors]);

  return { ...submit, formRef, alertRef };
};
