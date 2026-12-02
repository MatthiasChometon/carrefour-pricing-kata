import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';

/** The simulator while its segments load, at the size of the form and the empty result. */
const Loading = (): React.JSX.Element => {
  const t = useTranslations('Errors');
  return (
    <main id="main" className="mx-auto grid max-w-6xl gap-6 px-4 py-8" aria-busy="true">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <div className="grid gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="grid content-start gap-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-32" />
        </div>
        <Skeleton className="h-40 w-full" />
      </div>
    </main>
  );
};

export default Loading;
