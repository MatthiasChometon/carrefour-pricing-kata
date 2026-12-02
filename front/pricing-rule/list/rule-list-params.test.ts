import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULE_LIST,
  parseRuleListParams,
  ruleListQuery,
  sortedBy,
  type RuleListParams,
} from './rule-list-params';

describe('parseRuleListParams', () => {
  it('defaults to the highest priority first, page 1, no filter', () => {
    expect(parseRuleListParams({})).toEqual(DEFAULT_RULE_LIST);
  });

  it('reads every filter, the sort and the page', () => {
    expect(
      parseRuleListParams({
        status: 'active',
        kind: 'buy_x_get_y',
        segment: 'loyalty',
        sort: 'name',
        order: 'asc',
        page: '3',
      }),
    ).toEqual({
      status: 'active',
      kind: 'buy_x_get_y',
      segment: 'loyalty',
      sort: 'name',
      order: 'asc',
      page: 3,
    });
  });

  it.each([
    ['an unknown status', { status: 'deleted' }],
    ['an unknown kind', { kind: 'free' }],
    ['a segment with odd characters', { segment: "loyalty' or 1=1" }],
    ['an unknown sort', { sort: 'revenue' }],
    ['an unknown order', { order: 'up' }],
    ['a page 0', { page: '0' }],
    ['a decimal page', { page: '1.5' }],
    ['a page that is not a number', { page: 'two' }],
  ])('drops %s and keeps the defaults', (_case, search) => {
    expect(parseRuleListParams(search)).toEqual(DEFAULT_RULE_LIST);
  });

  it('keeps the valid parameters next to a wrong one', () => {
    expect(parseRuleListParams({ status: 'draft', page: '-4' })).toEqual({
      ...DEFAULT_RULE_LIST,
      status: 'draft',
    });
  });

  it('takes the first of a repeated parameter', () => {
    expect(parseRuleListParams({ status: ['archived', 'active'] }).status).toBe('archived');
  });
});

describe('ruleListQuery', () => {
  it('leaves the defaults out of the URL', () => {
    expect(ruleListQuery(DEFAULT_RULE_LIST)).toEqual({});
  });

  it('round-trips through the parser', () => {
    const params: RuleListParams = {
      status: 'active',
      segment: 'pass',
      sort: 'updatedAt',
      order: 'asc',
      page: 2,
    };

    expect(parseRuleListParams(ruleListQuery(params))).toEqual(params);
  });
});

describe('sortedBy', () => {
  it('flips the order of the current column and goes back to page 1', () => {
    expect(sortedBy({ ...DEFAULT_RULE_LIST, page: 4 }, 'priority')).toEqual({
      ...DEFAULT_RULE_LIST,
      order: 'asc',
    });
  });

  it('sorts names A to Z and the other columns highest or latest first', () => {
    expect(sortedBy(DEFAULT_RULE_LIST, 'name').order).toBe('asc');
    expect(sortedBy(DEFAULT_RULE_LIST, 'updatedAt').order).toBe('desc');
  });
});
