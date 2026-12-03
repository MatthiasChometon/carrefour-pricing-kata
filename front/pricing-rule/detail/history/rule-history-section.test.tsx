// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import type { RuleHistoryEntry, RuleHistoryPage } from '../../data/pricing-rule.type';
import { RuleHistorySection } from './rule-history-section';

vi.mock(
  '@/shared/i18n/navigation',
  async () => (await import('@/shared/testing/navigation-mock')).navigationMock,
);

const entry = (overrides: Partial<RuleHistoryEntry> = {}): RuleHistoryEntry => ({
  at: '2026-07-14T08:30:00.000Z',
  actor: '3',
  action: 'updated',
  subject: 'rule',
  changes: [],
  ...overrides,
});

const page = (
  items: RuleHistoryEntry[],
  overrides: Partial<RuleHistoryPage> = {},
): RuleHistoryPage => ({
  items,
  page: 1,
  pageSize: 10,
  total: items.length,
  ...overrides,
});

describe('RuleHistorySection', () => {
  it('lists who changed what, in Paris time, in the words of the rule page', () => {
    renderWithIntl(
      <RuleHistorySection
        ruleId={7}
        segments={[]}
        history={{
          ok: true,
          data: page([
            entry({
              changes: [
                { field: 'status', from: 'draft', to: 'active' },
                { field: 'amountOffCents', from: 150, to: 200 },
                { field: 'validUntil', from: null, to: '2026-08-01T22:00:00.000Z' },
                { field: 'description', from: null, to: 'Loyalty week' },
              ],
            }),
            entry({
              action: 'created',
              actor: 'seed',
              changes: [
                { field: 'percentageOff', from: null, to: 30 },
                { field: 'segmentCode', from: null, to: 'loyalty' },
              ],
            }),
            entry({
              action: 'deleted',
              subject: 'time_window',
              actor: null,
              changes: [{ field: 'isoWeekday', from: 6, to: null }],
            }),
          ]),
        }}
      />,
    );

    const list = screen.getByRole('list', { name: /newest first/ });
    const [first, second, third] = within(list)
      .getAllByRole('listitem')
      .filter((item) => item.parentElement === list);
    expect(first).toHaveTextContent('Jul 14, 2026, 10:30:00 AM');
    expect(first).toHaveTextContent('Rule changed by user 3');
    expect(first).toHaveTextContent('Status: Draft → becomes Active');
    expect(first).toHaveTextContent('Amount off: €1.50 → becomes €2.00');
    expect(first).toHaveTextContent('End: No end → becomes Aug 2, 2026, 12:00 AM');
    expect(first).toHaveTextContent('Description: —none → becomes Loyalty week');
    expect(second).toHaveTextContent('Rule created by seed');
    expect(second).toHaveTextContent('Percentage off: 30%');
    expect(second).toHaveTextContent('Customers: Loyalty card holders');
    expect(third).toHaveTextContent('Time window removed by an unknown author');
    expect(third).toHaveTextContent('Weekday: Saturday');
  });

  it('links the next page of a long history', () => {
    renderWithIntl(
      <RuleHistorySection
        ruleId={7}
        segments={[]}
        history={{ ok: true, data: page([entry()], { total: 25 }) }}
      />,
    );

    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/rules/7?historyPage=2',
    );
  });

  it('keeps the rule shown when its history cannot be read', () => {
    renderWithIntl(
      <RuleHistorySection
        ruleId={7}
        segments={[]}
        history={{
          ok: false,
          problem: { status: 503, title: 'Unavailable', detail: 'Down', correlationId: 'req-9' },
        }}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The history could not be loaded');
    expect(alert).toHaveTextContent('req-9');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
