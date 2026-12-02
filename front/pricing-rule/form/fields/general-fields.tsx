import { useTranslations } from 'next-intl';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type { RuleField } from '../values/rule-form.schema';
import type { RuleFormValues } from '../values/rule-form-values';

/** The rule's name and description, the only fields that never freeze. */
export const GeneralFields = ({
  values,
  errorOf,
}: {
  values: RuleFormValues;
  errorOf: (field: RuleField) => string | undefined;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-2 font-medium">{t('general')}</legend>
      <FormField id="rule-name" label={t('name')} error={errorOf('name')}>
        {(control) => (
          <Input {...control} name="name" autoComplete="off" defaultValue={values.name} />
        )}
      </FormField>
      <FormField id="rule-description" label={t('description')} error={errorOf('description')}>
        {(control) => (
          <Textarea {...control} name="description" defaultValue={values.description} rows={3} />
        )}
      </FormField>
    </fieldset>
  );
};
