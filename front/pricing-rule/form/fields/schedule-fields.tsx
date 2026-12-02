import { useTranslations } from 'next-intl';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import type { RuleField } from '../values/rule-form.schema';
import type { RuleFormValues } from '../values/rule-form-values';
import { TimeWindowsField } from './time-windows-field';

/** When the rule applies: its validity period and weekly time windows. Frozen keeps the end only. */
export const ScheduleFields = ({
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
  );
};
