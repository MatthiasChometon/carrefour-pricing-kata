import { describe, expect, it } from 'vitest';
import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import { resolveReference } from './resolve-reference.ts';

const NOVEMBER = { from: new Date('2026-11-01T00:00:00Z'), to: new Date('2026-12-01T00:00:00Z') };

describe('resolveReference', () => {
  it('defaults to the period of the same length just before', () => {
    // Act & Assert
    expect(resolveReference(NOVEMBER, {})).toEqual({
      from: new Date('2026-10-02T00:00:00Z'),
      to: NOVEMBER.from,
    });
  });

  it('keeps a reference of the same length that does not overlap', () => {
    // Arrange
    const august = { from: new Date('2026-08-01T00:00:00Z'), to: new Date('2026-08-31T00:00:00Z') };

    // Act & Assert
    expect(resolveReference(NOVEMBER, august)).toEqual(august);
  });

  it.each([
    ['one bound only', { from: new Date('2026-08-01T00:00:00Z') }],
    [
      'another length',
      { from: new Date('2026-08-01T00:00:00Z'), to: new Date('2026-09-01T00:00:00Z') },
    ],
    [
      'an overlap',
      { from: new Date('2026-11-15T00:00:00Z'), to: new Date('2026-12-15T00:00:00Z') },
    ],
    ['an empty reference', { from: NOVEMBER.from, to: NOVEMBER.from }],
  ])('rejects %s', (_case, reference) => {
    // Act & Assert
    expect(() => resolveReference(NOVEMBER, reference)).toThrow(InvalidReportPeriodError);
  });
});
