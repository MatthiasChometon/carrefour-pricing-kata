import { describe, expect, it } from 'vitest';
import {
  parseReportParams,
  periodLength,
  reportQuery,
  reportSortedBy,
  type ReportParams,
} from './report-params';
import { periodDays, periodInstants } from './report-period';

const TODAY = '2027-03-31';

const DEFAULTS: ReportParams = {
  from: '2027-03-02',
  to: TODAY,
  sort: 'revenue',
  order: 'desc',
  page: 1,
  metric: 'attributedRevenue',
  periodReset: false,
};

describe('parseReportParams', () => {
  it('shows the last 30 Paris days, today included, sorted by revenue by default', () => {
    expect(parseReportParams({}, TODAY)).toEqual(DEFAULTS);
    expect(periodLength(DEFAULTS.from, DEFAULTS.to)).toBe(30);
  });

  it('reads every filter of a shared link', () => {
    expect(
      parseReportParams(
        {
          from: '2027-01-01',
          to: '2027-01-31',
          segment: 'loyalty',
          kind: 'buy_x_get_y',
          sort: 'usage',
          order: 'asc',
          page: '3',
          metric: 'discount',
          rule: '42',
        },
        TODAY,
      ),
    ).toEqual({
      from: '2027-01-01',
      to: '2027-01-31',
      segment: 'loyalty',
      kind: 'buy_x_get_y',
      sort: 'usage',
      order: 'asc',
      page: 3,
      metric: 'discount',
      rule: 42,
      periodReset: false,
    });
  });

  it('ends the period today when only its start is given', () => {
    expect(parseReportParams({ from: '2027-03-20' }, TODAY)).toMatchObject({
      from: '2027-03-20',
      to: TODAY,
      periodReset: false,
    });
  });

  it.each<[string, Record<string, string>]>([
    ['a start after the end', { from: '2027-02-10', to: '2027-02-01' }],
    ['a day that does not exist', { from: '2027-02-30', to: '2027-03-01' }],
    ['a period longer than 366 days', { from: '2025-01-01', to: '2027-01-01' }],
    ['an end without a start', { to: '2027-03-01' }],
  ])('falls back to the default period and says so for %s', (_case, search) => {
    expect(parseReportParams(search, TODAY)).toMatchObject({
      from: DEFAULTS.from,
      to: DEFAULTS.to,
      periodReset: true,
    });
  });

  it.each<[string, Record<string, string | string[]>]>([
    ['an unknown sort', { sort: 'price' }],
    ['an unknown order', { order: 'up' }],
    ['a page below 1', { page: '0' }],
    ['a page that is not a number', { page: 'two' }],
    ['an unknown metric', { metric: 'margin' }],
    ['an unknown kind', { kind: 'bogo' }],
    ['a malformed segment', { segment: 'Loyal Customers' }],
    ['a rule id that is not a positive integer', { rule: '-4' }],
  ])('ignores %s', (_case, search) => {
    expect(parseReportParams(search, TODAY)).toEqual(DEFAULTS);
  });

  it('takes the first of repeated params', () => {
    expect(parseReportParams({ sort: ['units', 'usage'] }, TODAY).sort).toBe('units');
  });
});

describe('reportQuery', () => {
  it('always keeps the period and leaves the defaults out', () => {
    expect(reportQuery(DEFAULTS)).toEqual({ from: DEFAULTS.from, to: DEFAULTS.to });
  });

  it('round-trips through parseReportParams', () => {
    const params: ReportParams = {
      ...DEFAULTS,
      segment: 'pass',
      kind: 'percentage',
      sort: 'units',
      order: 'asc',
      page: 2,
      metric: 'usage',
      rule: 7,
    };
    expect(parseReportParams(reportQuery(params), TODAY)).toEqual(params);
  });
});

describe('reportSortedBy', () => {
  it('sorts a new column highest first and goes back to the first page', () => {
    expect(reportSortedBy({ ...DEFAULTS, page: 4 }, 'units')).toMatchObject({
      sort: 'units',
      order: 'desc',
      page: 1,
    });
  });

  it('turns the order round on a second click, then back', () => {
    const once = reportSortedBy(DEFAULTS, 'revenue');
    expect(once.order).toBe('asc');
    expect(reportSortedBy(once, 'revenue').order).toBe('desc');
  });
});

describe('report period sent to the API', () => {
  it('turns the included Paris days into instants, summer time included', () => {
    expect(periodInstants('2027-03-27', '2027-03-28')).toEqual({
      from: '2027-03-26T23:00:00.000Z',
      to: '2027-03-28T22:00:00.000Z',
    });
  });

  it('sends the day after the end as the exclusive bound of a day range', () => {
    expect(periodDays('2027-02-01', '2027-02-28')).toEqual({
      from: '2027-02-01',
      to: '2027-03-01',
    });
  });
});
