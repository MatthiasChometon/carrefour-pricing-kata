// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiResult } from '@/shared/api/api-result';
import type { Problem } from '@/shared/api/problem';
import { routerMock } from '@/shared/testing/navigation-mock';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import type { RefreshOutcome } from './refresh/refresh-outcome';
import type { ReportDashboard } from './report-dashboard.type';
import { parseReportParams } from './filters/report-params';
import type { RuleEffectiveness } from './report.type';
import { ReportsSkeleton } from './reports-skeleton';
import { ReportsView } from './reports-view';

vi.mock(
  '@/shared/i18n/navigation',
  async () => (await import('@/shared/testing/navigation-mock')).navigationMock,
);
vi.mock('next/form', () => ({
  default: (props: React.ComponentProps<'form'>): React.JSX.Element => <form {...props} />,
}));
// Recharts measures its container, which jsdom cannot do; the data table carries the figures.
vi.mock('./rule-focus/rule-trend-chart', () => ({ RuleTrendChart: (): null => null }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

const PARAMS = parseReportParams({ from: '2027-03-01', to: '2027-03-30' }, '2027-03-30');

const PERIOD = { from: '2027-02-28T23:00:00.000Z', to: '2027-03-30T22:00:00.000Z' };

const RULE: RuleEffectiveness = {
  ruleId: 31,
  name: 'Coffee -10 %',
  kind: 'percentage',
  status: 'active',
  segmentCode: null,
  lines: 40,
  units: 52,
  revenueCents: 123_450,
  attributedRevenueCents: 98_760,
  discountCents: 13_700,
  sales: 35,
  averageBasketCents: 3_527,
  eligibleSales: 50,
  usageRate: 0.7,
};

const FAILED: Problem = {
  status: 503,
  title: 'Unavailable',
  detail: 'Down.',
  correlationId: 'corr-42',
};

const failed = <T,>(): ApiResult<T> => ({ ok: false, problem: FAILED });

const DASHBOARD: ReportDashboard = {
  effectiveness: {
    ok: true,
    data: { period: PERIOD, items: [RULE], page: 1, pageSize: 20, total: 1 },
  },
  top: {
    ok: true,
    data: { period: PERIOD, metric: 'attributedRevenue', top: [RULE], flop: [RULE] },
  },
  focus: {
    ruleId: 31,
    name: 'Coffee -10 %',
    daily: {
      ok: true,
      data: {
        ruleId: 31,
        from: '2027-03-01',
        to: '2027-03-31',
        refreshedAt: '2027-03-30T05:00:00.000Z',
        days: [
          {
            day: '2027-03-28',
            lines: 3,
            units: 4,
            revenueCents: 2_400,
            attributedRevenueCents: 2_100,
            discountCents: 300,
          },
          {
            day: '2027-03-29',
            lines: 0,
            units: 0,
            revenueCents: 0,
            attributedRevenueCents: 0,
            discountCents: 0,
          },
        ],
      },
    },
    uplift: {
      ok: true,
      data: {
        ruleId: 31,
        period: PERIOD,
        reference: { from: '2027-01-29T23:00:00.000Z', to: '2027-02-28T23:00:00.000Z' },
        periodRevenueCents: 123_450,
        referenceRevenueCents: 100_000,
        upliftRate: 0.2345,
      },
    },
  },
};

const renderView = (
  dashboard: ReportDashboard = DASHBOARD,
  refresh?: () => Promise<RefreshOutcome>,
): void => {
  renderWithIntl(
    <ReportsView
      dashboard={dashboard}
      params={PARAMS}
      segments={[{ code: 'loyalty', label: 'Loyalty' }]}
      refresh={refresh}
    />,
  );
};

const section = (name: string): HTMLElement => screen.getByRole('region', { name });

describe('ReportsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows a placeholder with the final layout while loading', () => {
    renderWithIntl(<ReportsSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the period, the top and flop, the effectiveness and the rule in focus', () => {
    renderView();

    expect(screen.getByRole('heading', { level: 1, name: 'Rule effectiveness' })).toBeVisible();
    expect(screen.getByText(/From .*1.* to .*30.*, both included/)).toBeVisible();
    expect(within(section('Best and worst rules')).getAllByText('Coffee -10 %')).toHaveLength(2);

    const table = within(section('Effectiveness per rule'));
    expect(table.getByRole('status')).toHaveTextContent('1 rule in this period');
    const row = table.getByRole('row', { name: /Coffee -10 %/ });
    expect(within(row).getByRole('link', { name: 'Coffee -10 %' })).toHaveAttribute(
      'href',
      '/rules/31',
    );
    expect(row).toHaveTextContent('€1,234.50');
    expect(row).toHaveTextContent('70%');

    const focus = within(section('Trend of Coffee -10 %'));
    expect(focus.getByRole('table', { name: /Revenue and discount of Coffee -10 %/ })).toBeTruthy();
    expect(focus.getByText('+23.45%')).toBeVisible();
    expect(focus.getByText('Higher than in the reference period.')).toBeVisible();
  });

  it('shows the attributed revenue next to the raw one, says how they differ, ranks on it', () => {
    renderView();

    const table = within(section('Effectiveness per rule'));
    const row = table.getByRole('row', { name: /Coffee -10 %/ });
    expect(row).toHaveTextContent('€1,234.50');
    expect(row).toHaveTextContent('€987.60');
    expect(table.getByRole('link', { name: /Attributed revenue/ }).getAttribute('href')).toContain(
      'sort=attributedRevenue',
    );
    expect(table.getByRole('table')).toHaveAccessibleDescription(
      /^Revenue counts a line discounted by several rules/,
    );
    expect(
      within(section('Best and worst rules')).getByRole('heading', {
        name: 'Top on Attributed revenue',
      }),
    ).toBeVisible();
  });

  it('says the top and flop and the rule in focus ignore the segment and kind filters', () => {
    renderView();

    expect(
      within(section('Best and worst rules')).getByText(/^All segments and all kinds/),
    ).toBeVisible();
    expect(
      within(section('Trend of Coffee -10 %')).getByText(
        'All the sales of this rule, whatever the segment and kind filters.',
      ),
    ).toBeVisible();
  });

  it('sorts the table through links that keep the period', () => {
    renderView();

    const sort = within(section('Effectiveness per rule')).getByRole('link', { name: /Units/ });
    expect(sort.getAttribute('href')).toContain('from=2027-03-01');
    expect(sort.getAttribute('href')).toContain('sort=units');
  });

  it('says why each block is empty when no rule was valid in the period', () => {
    renderView({
      effectiveness: {
        ok: true,
        data: { period: PERIOD, items: [], page: 1, pageSize: 20, total: 0 },
      },
      top: { ok: true, data: { period: PERIOD, metric: 'revenue', top: [], flop: [] } },
      focus: undefined,
    });

    expect(
      within(section('Best and worst rules')).getByText('No rule in this period'),
    ).toBeVisible();
    expect(within(section('Effectiveness per rule')).getByText('No rule matches')).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('says when the rule in focus had no sale', () => {
    const focus = DASHBOARD.focus;
    if (focus === undefined || !focus.daily.ok) throw new Error('fixture');
    renderView({
      ...DASHBOARD,
      focus: { ...focus, daily: { ok: true, data: { ...focus.daily.data, days: [] } } },
    });

    expect(screen.getByText('No sale used this rule')).toBeVisible();
  });

  it('shows each failed block with its reference and a retry, the others still', async () => {
    const focus = DASHBOARD.focus;
    if (focus === undefined) throw new Error('fixture');
    renderView({
      effectiveness: failed(),
      top: DASHBOARD.top,
      focus: { ...focus, daily: failed(), uplift: failed() },
    });

    const alerts = screen.getAllByRole('alert');
    expect(alerts.map((alert) => alert.textContent)).toEqual([
      expect.stringContaining('The effectiveness could not be loaded'),
      expect.stringContaining('The daily trend could not be loaded'),
      expect.stringContaining('The uplift could not be loaded'),
    ]);
    expect(alerts[0]).toHaveTextContent('corr-42');
    expect(within(section('Best and worst rules')).getAllByText('Coffee -10 %')).toHaveLength(2);

    await userEvent.click(within(alerts[0] as HTMLElement).getByRole('button'));
    await waitFor(() => {
      expect(routerMock.refresh).toHaveBeenCalled();
    });
  });

  it('tells a reset period when the link asked for one the API refuses', () => {
    renderWithIntl(
      <ReportsView
        dashboard={DASHBOARD}
        params={parseReportParams({ from: '2027-04-01', to: '2027-03-01' }, '2027-03-30')}
        segments={[]}
        refresh={undefined}
      />,
    );

    expect(screen.getByText(/The period in the link was not valid/)).toBeVisible();
  });

  it('hides the refresh button from a data analyst', () => {
    renderView(DASHBOARD, undefined);

    expect(screen.queryByRole('button', { name: 'Refresh the statistics' })).toBeNull();
    expect(screen.getByText(/Daily statistics refreshed on/)).toBeVisible();
  });

  it('lets a pricing manager refresh, then reloads the dashboard', async () => {
    const refresh = vi.fn((): Promise<RefreshOutcome> => Promise.resolve({ ok: true }));
    renderView(DASHBOARD, refresh);

    await userEvent.click(screen.getByRole('button', { name: 'Refresh the statistics' }));

    await waitFor(() => {
      expect(routerMock.refresh).toHaveBeenCalled();
    });
    expect(toastMock.success).toHaveBeenCalledWith('Statistics refreshed.');
  });

  it('toasts why a refresh was refused', async () => {
    const refresh = vi.fn((): Promise<RefreshOutcome> =>
      Promise.resolve({ ok: false, error: 'rateLimited' }),
    );
    renderView(DASHBOARD, refresh);

    await userEvent.click(screen.getByRole('button', { name: 'Refresh the statistics' }));

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith(
        'The statistics were just refreshed. Try again in a minute.',
      );
    });
    expect(routerMock.refresh).not.toHaveBeenCalled();
  });
});
