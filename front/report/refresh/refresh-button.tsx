'use client';

import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { useRouter } from '@/shared/i18n/navigation';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import type { RefreshError, RefreshOutcome } from './refresh-outcome';

/**
 * Recomputes the daily statistics, then reloads the dashboard with them. Shown to a pricing
 * manager only; the action checks the role again.
 */
export const RefreshButton = ({
  refresh,
}: {
  refresh: () => Promise<RefreshOutcome>;
}): React.JSX.Element => {
  const t = useTranslations('Reports.refresh');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const errorMessage: Record<RefreshError, string> = {
    forbidden: t('errors.forbidden'),
    rateLimited: t('errors.rateLimited'),
    unavailable: t('errors.unavailable'),
    failed: t('errors.failed'),
  };
  const run = (): void => {
    startTransition(async () => {
      const outcome = await refresh();
      if (!outcome.ok) {
        toast.error(errorMessage[outcome.error]);
        return;
      }
      toast.success(t('done'));
      router.refresh();
    });
  };
  return (
    <Button variant="outline" size="sm" onClick={run} disabled={pending} aria-busy={pending}>
      <RefreshCw aria-hidden="true" className={cn(pending && 'motion-safe:animate-spin')} />
      {pending ? t('running') : t('button')}
    </Button>
  );
};
