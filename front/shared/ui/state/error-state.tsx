'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { useRouter } from '@/shared/i18n/navigation';
import { Button } from '../button';

/**
 * A block whose data could not be loaded: what failed, a support reference, and a retry that
 * renders the page again on the server.
 */
export const ErrorState = ({
  title,
  description,
  reference,
}: {
  title: string;
  description: string;
  reference?: string | undefined;
}): React.JSX.Element => {
  const t = useTranslations('Errors');
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  return (
    <div
      role="alert"
      className="border-destructive/40 grid justify-items-center gap-2 rounded-lg border px-4 py-10 text-center"
    >
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground max-w-prose text-sm">{description}</p>
      {reference !== undefined && (
        <p className="text-muted-foreground text-xs">{t('reference', { digest: reference })}</p>
      )}
      <Button
        variant="outline"
        disabled={retrying}
        aria-busy={retrying}
        onClick={() => {
          startRetry(() => {
            router.refresh();
          });
        }}
      >
        {t('retry')}
      </Button>
    </div>
  );
};
