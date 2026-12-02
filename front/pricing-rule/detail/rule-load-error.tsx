import { useTranslations } from 'next-intl';
import type { Problem } from '@/shared/api/problem';
import { ErrorState } from '@/shared/ui/state/error-state';
import { PageMain } from '@/shared/ui/page/page-main';

/** A rule page whose rule could not be read: what failed, and a retry. */
export const RuleLoadError = ({ problem }: { problem: Problem }): React.JSX.Element => {
  const t = useTranslations('Rules');
  return (
    <PageMain width="detail" className="grid gap-6">
      <ErrorState
        title={t('detail.loadErrorTitle')}
        description={t('loadError.description')}
        reference={problem.correlationId}
      />
    </PageMain>
  );
};
