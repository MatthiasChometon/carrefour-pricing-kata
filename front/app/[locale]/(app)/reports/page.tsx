import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getSession } from '@/shared/session/session';
import { loadSegments } from '@/shared/catalog/catalog-data';
import { canRefreshReports } from '@/report/refresh/can-refresh-reports';
import { refreshReports } from '@/report/refresh/refresh-reports.action';
import { loadReportDashboard } from '@/report/report-data';
import { parseReportParams } from '@/report/filters/report-params';
import { ReportsView } from '@/report/reports-view';
import { toParisDay } from '@/shared/format/paris-time';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('Reports'))('title'),
});

/** Rule effectiveness for both roles; its period, sort, page and rule in focus come from the URL. */
const ReportsPage = async ({
  searchParams,
}: PageProps<'/[locale]/reports'>): Promise<React.JSX.Element> => {
  const params = parseReportParams(await searchParams, toParisDay(new Date()));
  const [dashboard, segments, session] = await Promise.all([
    loadReportDashboard(params),
    loadSegments(),
    getSession(),
  ]);
  return (
    <ReportsView
      dashboard={dashboard}
      params={params}
      segments={segments.ok ? segments.data : []}
      refresh={canRefreshReports(session?.role) ? refreshReports : undefined}
    />
  );
};

export default ReportsPage;
