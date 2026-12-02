'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Category, CustomerSegment } from '@/shared/catalog/catalog.type';
import { Link, useRouter } from '@/shared/i18n/navigation';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { DiscountFields } from './fields/discount-fields';
import { FrozenFields } from './fields/frozen-fields';
import { validateRuleForm, type RuleFieldErrors } from './values/rule-form.schema';
import { INITIAL_RULE_FORM_STATE, type RuleFormState } from './saving/rule-form-state';
import { readRuleForm, type RuleFormValues } from './values/rule-form-values';
import { RuleFormAlert } from './rule-form-alert';
import { TargetFields } from './fields/target-fields';
import { TimeWindowsField } from './fields/time-windows-field';
import { useRuleFieldErrors } from './fields/use-rule-field-errors';

/** A new rule, or an existing one at the version and status it was read with. */
export type RuleFormMode =
  { kind: 'create' } | { kind: 'edit'; id: number; version: number; status: 'draft' | 'active' };

type SaveAction = (previous: RuleFormState, form: FormData) => Promise<RuleFormState>;

/** Errors found in the browser before sending, tied to the attempt they were found after. */
type BrowserCheck = { afterAttempt: number; errors: RuleFieldErrors };

/**
 * Creates or edits a rule. The browser runs the same schema as the Server Action before sending;
 * the API's refusals come back onto the fields. The first wrong field, or the message over the
 * form, takes the focus after each refused attempt.
 */
export const RuleForm = ({
  mode,
  initialValues,
  categories,
  segments,
  action,
}: {
  mode: RuleFormMode;
  initialValues: RuleFormValues;
  categories: readonly Category[];
  segments: readonly CustomerSegment[];
  action: SaveAction;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, INITIAL_RULE_FORM_STATE);
  const [browserCheck, setBrowserCheck] = useState<BrowserCheck | undefined>(undefined);
  const values = state.status === 'refused' ? state.values : initialValues;
  const [kind, setKind] = useState(values.kind);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const browserErrors =
    browserCheck?.afterAttempt === state.attempt ? browserCheck.errors : undefined;
  const fieldErrors = browserErrors ?? (state.status === 'refused' ? state.fieldErrors : {});
  const errorOf = useRuleFieldErrors(fieldErrors);
  const frozen = mode.kind === 'edit' && mode.status === 'active';

  useEffect(() => {
    if (state.status === 'saved') {
      toast.success(mode.kind === 'create' ? t('created') : t('updated'));
      router.push(`/rules/${String(state.ruleId)}`);
    }
  }, [state, mode.kind, router, t]);

  useEffect(() => {
    if (state.status !== 'refused' && browserErrors === undefined) {
      return;
    }
    const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalid ?? alertRef.current)?.focus();
  }, [state, browserErrors]);

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="grid gap-8"
      onSubmit={(event) => {
        const check = validateRuleForm(readRuleForm(new FormData(event.currentTarget)));
        if (!check.success) {
          event.preventDefault();
          setBrowserCheck({ afterAttempt: state.attempt, errors: check.errors });
          return;
        }
        setBrowserCheck(undefined);
      }}
    >
      {mode.kind === 'edit' && (
        <>
          <input type="hidden" name="ruleId" value={mode.id} />
          <input type="hidden" name="version" value={mode.version} />
          <input type="hidden" name="ruleStatus" value={mode.status} />
        </>
      )}
      {mode.kind === 'create' && <input type="hidden" name="ruleId" value="" />}
      {browserErrors === undefined && state.status === 'refused' && (
        <RuleFormAlert
          ref={alertRef}
          error={state.formError}
          detail={state.detail}
          reference={state.reference}
        />
      )}
      {browserErrors !== undefined && <RuleFormAlert ref={alertRef} error="invalid" />}
      <div key={state.attempt} className="grid gap-8">
        <fieldset className="grid gap-4">
          <legend className="mb-2 font-medium">{t('general')}</legend>
          <FormField id="rule-name" label={t('name')} error={errorOf('name')}>
            {(control) => (
              <Input {...control} name="name" autoComplete="off" defaultValue={values.name} />
            )}
          </FormField>
          <FormField id="rule-description" label={t('description')} error={errorOf('description')}>
            {(control) => (
              <Textarea
                {...control}
                name="description"
                defaultValue={values.description}
                rows={3}
              />
            )}
          </FormField>
        </fieldset>
        {frozen ? (
          <FrozenFields values={values} />
        ) : (
          <>
            <DiscountFields values={values} kind={kind} onKindChange={setKind} errorOf={errorOf} />
            <TargetFields
              values={values}
              categories={categories}
              segments={segments}
              errorOf={errorOf}
            />
          </>
        )}
        <fieldset className="grid gap-4">
          <legend className="mb-2 font-medium">{t('schedule')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {!frozen && (
              <FormField id="rule-validFrom" label={t('validFrom')} error={errorOf('validFrom')}>
                {(control) => (
                  <Input
                    {...control}
                    type="datetime-local"
                    name="validFrom"
                    defaultValue={values.validFrom}
                  />
                )}
              </FormField>
            )}
            <FormField
              id="rule-validUntil"
              label={t('validUntil')}
              hint={t('validUntilHint')}
              error={errorOf('validUntil')}
            >
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  name="validUntil"
                  defaultValue={values.validUntil}
                />
              )}
            </FormField>
          </div>
          {!frozen && <TimeWindowsField windows={values.windows} error={errorOf('windows')} />}
        </fieldset>
        <fieldset className="grid gap-4">
          <legend className="mb-2 font-medium">{t('ranking')}</legend>
          <FormField
            id="rule-priority"
            label={t('priority')}
            hint={t('priorityHint')}
            error={errorOf('priority')}
          >
            {(control) => (
              <Input
                {...control}
                name="priority"
                inputMode="numeric"
                defaultValue={values.priority}
                className="max-w-32"
              />
            )}
          </FormField>
          {!frozen && (
            <div className="flex items-start gap-2">
              <Checkbox
                id="rule-stackable"
                name="stackable"
                defaultChecked={values.stackable}
                aria-describedby="rule-stackable-hint"
                className="mt-0.5"
              />
              <div className="grid gap-1">
                <label htmlFor="rule-stackable" className="text-sm font-medium">
                  {t('stackable')}
                </label>
                <p id="rule-stackable-hint" className="text-muted-foreground text-xs">
                  {t('stackableHint')}
                </p>
              </div>
            </div>
          )}
        </fieldset>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? t('saving') : mode.kind === 'create' ? t('create') : t('save')}
        </Button>
        <Link
          href={mode.kind === 'create' ? '/rules' : `/rules/${String(mode.id)}`}
          className={buttonVariants({ variant: 'ghost' })}
        >
          {t('cancel')}
        </Link>
      </div>
    </form>
  );
};
