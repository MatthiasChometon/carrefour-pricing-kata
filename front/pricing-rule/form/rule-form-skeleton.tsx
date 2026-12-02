import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';
import { PageMain } from '@/shared/ui/page/page-main';

const BLOCKS = ['general', 'discount', 'target', 'schedule'] as const;

/** The create or edit page while it loads, at the size of the form. */
export const RuleFormSkeleton = (): React.JSX.Element => {
  const t = useTranslations('Errors');
  return (
    <PageMain width="form" busy className="grid gap-6">
      <span className="sr-only" role="status">
        {t('loading')}
      </span>
      <Skeleton className="h-5 w-24" />
      <div className="grid gap-2">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {BLOCKS.map((block) => (
        <div key={block} className="grid gap-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
      <Skeleton className="h-9 w-32" />
    </PageMain>
  );
};
