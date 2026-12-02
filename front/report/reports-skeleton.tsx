import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';

/** The dashboard while it loads, block for block at the size of what replaces it. */
export const ReportsSkeleton = (): React.JSX.Element => {
  const t = useTranslations('Errors');
  return (
    <main id="main" className="mx-auto grid max-w-6xl gap-8 px-4 py-8" aria-busy="true">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <div className="grid gap-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-72 max-w-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
      <div className="grid gap-2">
        <Skeleton className="h-6 w-56" />
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
      <Skeleton className="h-96 w-full" />
    </main>
  );
};
