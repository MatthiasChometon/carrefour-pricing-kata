import { getTranslations } from 'next-intl/server';
import { Skeleton } from '@/shared/ui/skeleton';

/** Placeholder with the page's footprint, so nothing jumps when the content arrives. */
const Loading = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Errors');
  return (
    <main id="main" className="mx-auto grid max-w-5xl gap-4 px-4 py-8" aria-busy="true">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <Skeleton className="h-32 w-full" />
    </main>
  );
};

export default Loading;
