import { useTranslations } from 'next-intl';
import type { RuleStatusError } from './rule-status-error';

/** The sentence telling why a status change was refused. */
export const useStatusErrorMessage = (): ((error: RuleStatusError) => string) => {
  const t = useTranslations('Rules.actions.errors');
  const messages: Record<RuleStatusError, string> = {
    forbidden: t('forbidden'),
    conflict: t('conflict'),
    expired: t('expired'),
    notDeletable: t('notDeletable'),
    invalidTransition: t('invalidTransition'),
    notFound: t('notFound'),
    unavailable: t('unavailable'),
    failed: t('failed'),
  };
  return (error) => messages[error];
};
