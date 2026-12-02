'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { useRouter } from '@/shared/i18n/navigation';
import { Button } from '@/shared/ui/button';
import type { RuleFormError } from './saving/rule-problem';

/**
 * Why the whole save was refused, over the form. A conflict offers to reload the rule: the page
 * then renders the newer version and the form starts again from it.
 */
export const RuleFormAlert = ({
  error,
  detail,
  reference,
  ref,
}: {
  error: RuleFormError;
  detail?: string | undefined;
  reference?: string | undefined;
  ref: React.Ref<HTMLDivElement>;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  const router = useRouter();
  const [reloading, startReload] = useTransition();
  const messages: Record<RuleFormError, string> = {
    invalid: t('formErrors.invalid'),
    conflict: t('formErrors.conflict'),
    frozen: t('formErrors.frozen'),
    archived: t('formErrors.archived'),
    forbidden: t('formErrors.forbidden'),
    notFound: t('formErrors.notFound'),
    rejected: t('formErrors.rejected', { detail: detail ?? '' }),
    unavailable: t('formErrors.unavailable'),
  };
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="border-destructive/40 text-destructive grid gap-2 rounded-md border p-4 text-sm outline-none"
    >
      <p>{messages[error]}</p>
      {reference !== undefined && (
        <p className="text-muted-foreground text-xs">{t('reference', { reference })}</p>
      )}
      {error === 'conflict' && (
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          disabled={reloading}
          onClick={() => {
            startReload(() => {
              router.refresh();
            });
          }}
        >
          {t('reload')}
        </Button>
      )}
    </div>
  );
};
