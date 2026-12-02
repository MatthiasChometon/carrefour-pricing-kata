import { describe, expect, it } from 'vitest';
import { toProductSearchFilters } from './product-search-filters.ts';

describe('toProductSearchFilters', () => {
  it('filters nothing without criteria', () => {
    expect(toProductSearchFilters({ limit: 20 })).toEqual({ where: '', values: [] });
  });

  it('matches a part of the label or the start of the EAN, through placeholders', () => {
    expect(toProductSearchFilters({ text: 'cof', limit: 20 })).toEqual({
      where: 'where (p.label ilike $1 or p.ean like $2)',
      values: ['%cof%', 'cof%'],
    });
  });

  it('escapes the LIKE wildcards typed by the user', () => {
    expect(toProductSearchFilters({ text: '50%_\\', limit: 20 }).values).toEqual([
      '%50\\%\\_\\\\%',
      '50\\%\\_\\\\%',
    ]);
  });

  it('combines the text with the ids', () => {
    expect(toProductSearchFilters({ text: 'a', ids: [3, 4], limit: 20 })).toEqual({
      where: 'where (p.label ilike $1 or p.ean like $2) and p.id = any($3::bigint[])',
      values: ['%a%', 'a%', [3, 4]],
    });
  });
});
