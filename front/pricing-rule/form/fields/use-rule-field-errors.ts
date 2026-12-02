import { useTranslations } from 'next-intl';
import type { RuleField, RuleFieldError, RuleFieldErrors } from '../values/rule-form.schema';

/** The translated message of each field's error, or undefined for a field without one. */
export const useRuleFieldErrors = (
  errors: RuleFieldErrors,
): ((field: RuleField) => string | undefined) => {
  const t = useTranslations('Rules.form.errors');
  const messages: Record<RuleFieldError, string> = {
    nameBlank: t('nameBlank'),
    nameTooLong: t('nameTooLong'),
    descriptionTooLong: t('descriptionTooLong'),
    percentageInvalid: t('percentageInvalid'),
    percentageOutOfRange: t('percentageOutOfRange'),
    percentageTooPrecise: t('percentageTooPrecise'),
    amountInvalid: t('amountInvalid'),
    amountNotPositive: t('amountNotPositive'),
    quantityBelowOne: t('quantityBelowOne'),
    productRequired: t('productRequired'),
    categoryRequired: t('categoryRequired'),
    targetInvalid: t('targetInvalid'),
    segmentUnknown: t('segmentUnknown'),
    productUnknown: t('productUnknown'),
    categoryUnknown: t('categoryUnknown'),
    validFromInvalid: t('validFromInvalid'),
    validUntilInvalid: t('validUntilInvalid'),
    periodReversed: t('periodReversed'),
    validityEndPast: t('validityEndPast'),
    priorityOutOfRange: t('priorityOutOfRange'),
    windowWeekdayInvalid: t('windowWeekdayInvalid'),
    windowTimeInvalid: t('windowTimeInvalid'),
    windowReversed: t('windowReversed'),
    windowsOverlap: t('windowsOverlap'),
    tooManyWindows: t('tooManyWindows'),
    invalidValue: t('invalidValue'),
  };
  return (field) => {
    const error = errors[field];
    return error === undefined ? undefined : messages[error];
  };
};
