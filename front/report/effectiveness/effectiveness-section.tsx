import { useTranslations } from 'next-intl';
import type { ApiResult } from '@/shared/api/api-result';
import { EffectivenessBody } from './effectiveness-body';
import type { ReportParams } from '../filters/report-params';
import type { EffectivenessPage } from '../report.type';

/** The effectiveness of every rule of the period, sorted and paged through the URL. */
export const EffectivenessSection = ({
  effectiveness,
  params,
}: {
  effectiveness: ApiResult<EffectivenessPage>;
  params: ReportParams;
}): React.JSX.Element => {
  const t = useTranslations('Reports.effectiveness');
  return (
    <section aria-labelledby="effectiveness" className="grid gap-3">
      <div className="grid gap-1">
        <h2 id="effectiveness" className="text-lg font-semibold">
          {t('title')}
        </h2>
        <p className="text-muted-foreground max-w-prose text-sm">{t('description')}</p>
        <p id="effectiveness-revenues" className="text-muted-foreground max-w-prose text-sm">
          {t('revenues')}
        </p>
      </div>
      <EffectivenessBody effectiveness={effectiveness} params={params} />
    </section>
  );
};
