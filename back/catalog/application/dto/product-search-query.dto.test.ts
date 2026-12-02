import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ProductSearchQueryDto } from './product-search-query.dto.ts';

const invalidFields = (query: Record<string, string>): string[] =>
  validateSync(plainToInstance(ProductSearchQueryDto, query)).map((error) => error.property);

const TOO_MANY_IDS = Array.from({ length: 101 }, (_, index) => index + 1).join(',');

describe('ProductSearchQueryDto', () => {
  it('reads comma-separated ids', () => {
    expect(plainToInstance(ProductSearchQueryDto, { ids: '12,7' }).ids).toEqual([12, 7]);
    expect(invalidFields({ ids: '12,7', search: 'cof', limit: '5' })).toEqual([]);
  });

  it.each([['1e3'], ['-4'], ['0'], ['a,1'], ['1,,2'], [TOO_MANY_IDS]])(
    'refuses the ids %j',
    (ids) => {
      expect(invalidFields({ ids })).toEqual(['ids']);
    },
  );

  it.each([['0'], ['101'], ['2.5']])('refuses the limit %j', (limit) => {
    expect(invalidFields({ limit })).toEqual(['limit']);
  });

  it('refuses a search text over 100 characters', () => {
    expect(invalidFields({ search: 'a'.repeat(101) })).toEqual(['search']);
  });
});
