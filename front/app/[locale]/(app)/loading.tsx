import { getTranslations } from 'next-intl/server';
import { Skeleton } from '@/shared/ui/skeleton';
import { PageMain } from '@/shared/ui/page/page-main';

/** Placeholder with the page's footprint, so nothing jumps when the content arrives. */
const Loading = async (): Promise<React.JSX.Element> => {
  const t = await getTranslations('Errors');
  return (
    <PageMain width="home" busy className="grid gap-4">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <Skeleton className="h-32 w-full" />
    </PageMain>
  );
};

export default Loading;
