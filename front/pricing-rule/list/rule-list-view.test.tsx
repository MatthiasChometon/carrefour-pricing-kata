// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiResult } from '@/shared/api/api-result';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import type { RuleCatalog } from '../display/rule-catalog.type';
import type { PricingRule, PricingRulePage } from '../data/pricing-rule.type';
import { DEFAULT_RULE_LIST, type RuleListParams } from './rule-list-params';
import { RuleListSkeleton } from './rule-list-skeleton';
import { RuleListView } from './rule-list-view';

vi.mock(
  '@/shared/i18n/navigation',
  async () => (await import('@/shared/testing/navigation-mock')).navigationMock,
);
vi.mock('next/form', () => ({
  default: (props: React.ComponentProps<'form'>): React.JSX.Element => <form {...props} />,
}));

const CATALOG: RuleCatalog = {
  segments: [{ code: 'loyalty', label: 'Loyalty' }],
  categories: [{ id: 3, code: 'coffee', label: 'Coffee' }],
  productLabels: { 12: 'Espresso beans 1 kg' },
};

const RULE: PricingRule = {
  id: 31,
  kind: 'percentage',
  percentageOff: 10,
  name: 'Coffee -10 %',
  description: null,
  productId: 12,
  categoryId: null,
  segmentCode: 'loyalty',
  validFrom: '2026-11-30T23:00:00.000Z',
  validUntil: null,
  priority: 50,
  stackable: false,
  status: 'active',
  version: 2,
  timeWindows: [],
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-02T08:00:00.000Z',
};

const page = (items: PricingRule[], total = items.length): ApiResult<PricingRulePage> => ({
  ok: true,
  data: { items, page: 1, pageSize: 20, total },
});

const renderList = (
  result: ApiResult<PricingRulePage>,
  {
    canWrite = true,
    params = DEFAULT_RULE_LIST,
  }: { canWrite?: boolean; params?: RuleListParams } = {},
): void => {
  renderWithIntl(
    <RuleListView result={result} params={params} canWrite={canWrite} catalog={CATALOG} />,
  );
};

describe('RuleListView', () => {
  it('shows a placeholder with the final layout while loading', () => {
    renderWithIntl(<RuleListSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
  });

  it('lists the rules with their status, discount, target, segment and Paris dates', () => {
    renderList(page([RULE]));

    expect(screen.getByRole('status')).toHaveTextContent('1 rule');
    const row = screen.getByRole('row', { name: /Coffee -10 %/ });
    expect(within(row).getByRole('link', { name: 'Coffee -10 %' })).toHaveAttribute(
      'href',
      '/rules/31',
    );
    expect(row).toHaveTextContent('Active');
    expect(row).toHaveTextContent('10% off');
    expect(row).toHaveTextContent('Product: Espresso beans 1 kg');
    expect(row).toHaveTextContent('Loyalty card holders');
    expect(row).toHaveTextContent('From Dec 1, 2026, 12:00 AM, no end');
  });

  it('marks the sorted column and links each header to the other order', () => {
    renderList(page([RULE]));

    expect(screen.getByRole('columnheader', { name: /Priority/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(screen.getByRole('link', { name: 'Priority' })).toHaveAttribute(
      'href',
      '/rules?order=asc',
    );
    expect(screen.getByRole('link', { name: 'Name' })).toHaveAttribute(
      'href',
      '/rules?sort=name&order=asc',
    );
  });

  it('keeps the filters in the page links', () => {
    renderList(page([RULE], 45), { params: { ...DEFAULT_RULE_LIST, status: 'active' } });

    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/rules?status=active&page=2',
    );
  });

  it('invites a manager to create the first rule when there is none', () => {
    renderList(page([]));

    expect(screen.getByRole('status')).toHaveTextContent('No rule yet');
    expect(screen.getAllByRole('link', { name: 'New rule' })).toHaveLength(2);
  });

  it('says when the filters match nothing', () => {
    renderList(page([]), { params: { ...DEFAULT_RULE_LIST, kind: 'buy_x_get_y' } });

    expect(screen.getByRole('status')).toHaveTextContent('No rule matches these filters');
  });

  it('hides every write action from a data analyst', () => {
    renderList(page([]), { canWrite: false });

    expect(screen.getByRole('status')).toHaveTextContent('No pricing rule has been created yet.');
    expect(screen.queryByRole('link', { name: 'New rule' })).not.toBeInTheDocument();
  });

  it('shows the failure, its reference and a retry', () => {
    renderList({
      ok: false,
      problem: { status: 503, title: 'Unavailable', detail: 'Down', correlationId: 'req-9' },
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The rules could not be loaded');
    expect(alert).toHaveTextContent('req-9');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeEnabled();
  });
});
