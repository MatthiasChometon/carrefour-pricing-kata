import { useTranslations } from 'next-intl';
import { Skeleton } from '@/shared/ui/skeleton';
import { PageMain } from '@/shared/ui/page/page-main';

/**
 * The rule detail while it loads, at its final size: the rule card and the history card. The
 * shadowing warning shows for few rules, so it is not reserved: it pushes the cards down instead.
 */
export const RuleDetailSkeleton = (): React.JSX.Element => {
  const t = useTranslations('Errors');
  return (
    <PageMain width="detail" busy className="grid gap-6">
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
      <Skeleton className="h-96 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </PageMain>
  );
};
