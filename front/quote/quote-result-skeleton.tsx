import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';

/** The result while the basket is priced, at the size of a two-line result. */
export const QuoteResultSkeleton = (): React.JSX.Element => {
  const t = useTranslations('Simulator.result');
  return (
    <div className="grid gap-4" aria-busy="true">
      <span className="sr-only">{t('pricing')}</span>
      <div className="grid gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
};
