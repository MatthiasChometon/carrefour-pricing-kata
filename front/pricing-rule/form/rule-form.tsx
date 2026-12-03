'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Category, CustomerSegment } from '@/shared/catalog/catalog.type';
import { Link } from '@/shared/i18n/navigation';
import { Button, buttonVariants } from '@/shared/ui/button';
import { DiscountFields } from './fields/discount-fields';
import { FrozenFields } from './fields/frozen-fields';
import { GeneralFields } from './fields/general-fields';
import { RankingFields } from './fields/ranking-fields';
import { ScheduleFields } from './fields/schedule-fields';
import { TargetFields } from './fields/target-fields';
import { editedField } from './field-errors/edited-field';
import { useRuleFieldErrors } from './field-errors/use-rule-field-errors';
import { useStandingErrors } from './field-errors/use-standing-errors';
import { RuleFormAlert } from './rule-form-alert';
import { useRuleFormSubmit, type SaveAction } from './saving/use-rule-form-submit';
import type { RuleFieldErrors } from './values/rule-form.schema';
import type { RuleFormValues } from './values/rule-form-values';

const NO_ERRORS: RuleFieldErrors = {};

/** A new rule, or an existing one at the version and status it was read with. */
export type RuleFormMode =
  { kind: 'create' } | { kind: 'edit'; id: number; version: number; status: 'draft' | 'active' };

/** The hidden fields telling the Server Action which rule, at which version, is saved. */
const EditedRuleFields = ({ mode }: { mode: RuleFormMode }): React.JSX.Element =>
  mode.kind === 'edit' ? (
    <>
      <input type="hidden" name="ruleId" value={mode.id} />
      <input type="hidden" name="version" value={mode.version} />
      <input type="hidden" name="ruleStatus" value={mode.status} />
    </>
  ) : (
    <input type="hidden" name="ruleId" value="" />
  );

/**
 * Creates or edits a rule. The browser runs the same schema as the Server Action before sending;
 * the API's refusals come back onto the fields, each one until its field is edited. An active rule
 * shows its frozen fields read-only.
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
  const { state, formAction, pending, browserErrors, onSubmit, formRef, alertRef } =
    useRuleFormSubmit(action, mode.kind === 'create');
  const values = state.status === 'refused' ? state.values : initialValues;
  const [kind, setKind] = useState(values.kind);
  const { standing, markEdited } = useStandingErrors(
    browserErrors ?? (state.status === 'refused' ? state.fieldErrors : NO_ERRORS),
  );
  const errorOf = useRuleFieldErrors(standing);
  const frozen = mode.kind === 'edit' && mode.status === 'active';

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="grid gap-8"
      onSubmit={onSubmit}
      onChange={(event) => {
        const field = editedField(event.target);
        if (field !== undefined) {
          markEdited(field);
        }
      }}
    >
      <EditedRuleFields mode={mode} />
      {browserErrors === undefined && state.status === 'refused' && (
        <RuleFormAlert ref={alertRef} error={state.formError} reference={state.reference} />
      )}
      {browserErrors !== undefined && <RuleFormAlert ref={alertRef} error="invalid" />}
      <div key={state.attempt} className="grid gap-8">
        <GeneralFields values={values} errorOf={errorOf} />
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
              onProductChange={() => {
                markEdited('productId');
              }}
            />
          </>
        )}
        <ScheduleFields values={values} frozen={frozen} errorOf={errorOf} />
        <RankingFields values={values} frozen={frozen} errorOf={errorOf} />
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
