import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { EFFECTIVENESS_SORTS } from '../../domain/effectiveness/ordering/effectiveness-sort.ts';
import { DailyStatsQueryDto } from './daily-stats/daily-stats-query.dto.ts';
import { EffectivenessQueryDto } from './effectiveness/effectiveness-query.dto.ts';
import { TopRulesQueryDto } from './ranking/top-rules-query.dto.ts';

const invalidFields = (dto: new () => object, query: Record<string, string>): string[] =>
  validateSync(plainToInstance(dto, query)).map((error) => error.property);

describe('report queries', () => {
  it('accept the whitelisted sorts only', () => {
    // Act & Assert
    for (const sort of EFFECTIVENESS_SORTS) {
      expect(invalidFields(EffectivenessQueryDto, { sort })).toEqual([]);
    }
    expect(invalidFields(EffectivenessQueryDto, { sort: 'name desc, 1' })).toEqual(['sort']);
    expect(invalidFields(TopRulesQueryDto, { metric: 'margin' })).toEqual(['metric']);
  });

  it.each([
    [{ from: '2026-13-01T00:00:00Z' }, 'from'],
    [{ order: 'up' }, 'order'],
    [{ kind: 'bogus' }, 'kind'],
    [{ pageSize: '101' }, 'pageSize'],
    [{ page: '0' }, 'page'],
  ])('reject the effectiveness query %o', (query, field) => {
    // Act & Assert
    expect(invalidFields(EffectivenessQueryDto, query)).toEqual([field]);
  });

  it.each([['0'], ['51'], ['2.5']])('reject a top limit of %s', (limit) => {
    // Act & Assert
    expect(invalidFields(TopRulesQueryDto, { limit })).toEqual(['limit']);
  });

  it.each([['2026-02-30'], ['2026-11-01T00:00:00Z'], ['20261101']])('reject the day %s', (from) => {
    // Act & Assert
    expect(invalidFields(DailyStatsQueryDto, { from })).toEqual(['from']);
  });
});
