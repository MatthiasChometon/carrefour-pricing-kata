import { useTranslations } from 'next-intl';
import { Checkbox } from '@/shared/ui/checkbox';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import type { RuleField } from '../values/rule-form.schema';
import type { RuleFormValues } from '../values/rule-form-values';

/** How the rule ranks against the others: its priority, and whether it stacks (not once frozen). */
export const RankingFields = ({
  values,
  frozen,
  errorOf,
}: {
  values: RuleFormValues;
  frozen: boolean;
  errorOf: (field: RuleField) => string | undefined;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  return (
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
  );
};
