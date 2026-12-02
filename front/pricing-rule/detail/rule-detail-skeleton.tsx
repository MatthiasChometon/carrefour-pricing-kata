import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';

/** The rule detail while it loads, at its final size. */
export const RuleDetailSkeleton = (): React.JSX.Element => {
  const t = useTranslations('Errors');
  return (
    <main id="main" className="mx-auto grid max-w-4xl gap-6 px-4 py-8" aria-busy="true">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <Skeleton className="h-5 w-24" />
      <div className="grid gap-2">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="grid gap-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-9 w-80 max-w-full" />
      </div>
      <Skeleton className="h-96 w-full" />
    </main>
  );
};
