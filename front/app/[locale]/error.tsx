'use client';

import * as Sentry from '@sentry/nextjs';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/shared/ui/button';
import { PageMain } from '@/shared/ui/page/page-main';

/** A page that failed to render: a way to retry and a reference for support, never the stack. */
const ErrorBoundary = ({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element => {
  const t = useTranslations('Errors');

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <PageMain width="narrow" className="grid gap-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t('errorTitle')}</h1>
      <p className="text-muted-foreground">{t('errorDescription')}</p>
      {error.digest !== undefined && (
        <p className="text-muted-foreground text-xs">{t('reference', { digest: error.digest })}</p>
      )}
      <div>
        <Button onClick={reset}>{t('retry')}</Button>
      </div>
    </PageMain>
  );
};

export default ErrorBoundary;
