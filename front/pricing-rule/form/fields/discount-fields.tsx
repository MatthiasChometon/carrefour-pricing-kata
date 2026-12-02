import { useTranslations } from 'next-intl';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { NativeSelect } from '@/shared/ui/native-select';
import { useKindName } from '@/shared/pricing-vocabulary/use-kind-name';
import { PRICING_RULE_KINDS, type PricingRuleKind } from '@/shared/pricing-vocabulary/rule-kind';
import type { RuleField } from '../values/rule-form.schema';
import type { RuleFormValues } from '../values/rule-form-values';

/** The discount kind, then only the amount fields of that kind. */
export const DiscountFields = ({
  values,
  kind,
  onKindChange,
  errorOf,
}: {
  values: RuleFormValues;
  kind: PricingRuleKind;
  onKindChange: (kind: PricingRuleKind) => void;
  errorOf: (field: RuleField) => string | undefined;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  const kindName = useKindName();
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-2 font-medium">{t('discount')}</legend>
      <FormField id="rule-kind" label={t('kind')}>
        {(control) => (
          <NativeSelect
            {...control}
            name="kind"
            value={kind}
            onChange={(event) => {
              onKindChange(event.target.value as PricingRuleKind);
            }}
          >
            {PRICING_RULE_KINDS.map((option) => (
              <option key={option} value={option}>
                {kindName[option]}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
      {kind === 'percentage' && (
        <FormField
          id="rule-percentageOff"
          label={t('percentageOff')}
          hint={t('percentageHint')}
          error={errorOf('percentageOff')}
        >
          {(control) => (
            <Input
              {...control}
              name="percentageOff"
              inputMode="decimal"
              defaultValue={values.percentageOff}
              className="max-w-40"
            />
          )}
        </FormField>
      )}
      {kind === 'fixed_amount' && (
        <FormField
          id="rule-amountOff"
          label={t('amountOff')}
          hint={t('amountHint')}
          error={errorOf('amountOff')}
        >
          {(control) => (
            <Input
              {...control}
              name="amountOff"
              inputMode="decimal"
              defaultValue={values.amountOff}
              className="max-w-40"
            />
          )}
        </FormField>
      )}
      {kind === 'buy_x_get_y' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="rule-buyQuantity" label={t('buyQuantity')} error={errorOf('buyQuantity')}>
            {(control) => (
              <Input
                {...control}
                name="buyQuantity"
                inputMode="numeric"
                defaultValue={values.buyQuantity}
              />
            )}
          </FormField>
          <FormField id="rule-getQuantity" label={t('getQuantity')} error={errorOf('getQuantity')}>
            {(control) => (
              <Input
                {...control}
                name="getQuantity"
                inputMode="numeric"
                defaultValue={values.getQuantity}
              />
            )}
          </FormField>
        </div>
      )}
    </fieldset>
  );
};
