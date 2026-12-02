import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { loadSegments } from '@/shared/catalog/catalog-data';
import { simulateQuote } from '@/quote/form/submission/simulate-quote.action';
import { Simulator } from '@/quote/form/simulator';
import { toParisWallTime } from '@/shared/format/paris-time';
import { ErrorState } from '@/shared/ui/state/error-state';
import { PageMain } from '@/shared/ui/page/page-main';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('Simulator'))('title'),
});

/** Prices a basket with the rules in force, for both roles; nothing is recorded. */
const SimulatorPage = async (): Promise<React.JSX.Element> => {
  const [segments, t] = await Promise.all([loadSegments(), getTranslations('Simulator')]);
  return (
    <PageMain width="wide" className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground max-w-prose text-sm">{t('description')}</p>
      </div>
      {segments.ok ? (
        <Simulator
          segments={segments.data}
          now={toParisWallTime(new Date())}
          action={simulateQuote}
        />
      ) : (
        <ErrorState
          title={t('loadErrorTitle')}
          description={t('loadErrorDescription')}
          reference={segments.problem.correlationId}
        />
      )}
    </PageMain>
  );
};

export default SimulatorPage;
