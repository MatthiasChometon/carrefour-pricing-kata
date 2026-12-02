import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';
import { PageMain } from '@/shared/ui/page/page-main';

const ROWS = 8;

/** The rules page while it loads: header, filters and rows at their final size, so nothing jumps. */
export const RuleListSkeleton = (): React.JSX.Element => {
  const t = useTranslations('Errors');
  return (
    <PageMain width="wide" busy className="grid gap-6">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <div className="grid gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end">
        {[0, 1, 2].map((filter) => (
          <div key={filter} className="grid gap-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
        <Skeleton className="h-9 w-40" />
      </div>
      <div className="grid gap-4">
        <Skeleton className="h-5 w-24" />
        <div className="grid gap-px">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: ROWS }, (_, row) => (
            <Skeleton key={row} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </PageMain>
  );
};
