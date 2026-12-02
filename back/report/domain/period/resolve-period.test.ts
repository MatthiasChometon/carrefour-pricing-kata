import { describe, expect, it } from 'vitest';
import { REPORT_NOW } from '../../testing/report-clock.ts';
import { InvalidReportPeriodError } from './invalid-report-period.error.ts';
import { resolvePeriod } from './resolve-period.ts';

describe('resolvePeriod', () => {
  it('defaults to the last 30 days up to now', () => {
    // Act
    const period = resolvePeriod({}, REPORT_NOW);

    // Assert
    expect(period).toEqual({ from: new Date('2026-11-01T09:00:00Z'), to: REPORT_NOW });
  });

  it('counts the 30 default days back from the requested end', () => {
    // Act
    const period = resolvePeriod({ to: new Date('2026-06-30T22:00:00Z') }, REPORT_NOW);

    // Assert
    expect(period.from).toEqual(new Date('2026-05-31T22:00:00Z'));
  });

  it('keeps both requested bounds', () => {
    // Arrange
    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-02-01T00:00:00Z');

    // Act & Assert
    expect(resolvePeriod({ from, to }, REPORT_NOW)).toEqual({ from, to });
  });

  it('accepts exactly 366 days', () => {
    // Arrange
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');

    // Act & Assert
    expect(resolvePeriod({ from, to }, REPORT_NOW)).toEqual({ from, to });
  });

  it.each([
    ['an empty period', '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z'],
    ['a reversed period', '2026-11-02T00:00:00Z', '2026-11-01T00:00:00Z'],
    ['366 days and a millisecond', '2025-01-01T00:00:00Z', '2026-01-02T00:00:00.001Z'],
  ])('rejects %s', (_case, from, to) => {
    // Act & Assert
    expect(() => resolvePeriod({ from: new Date(from), to: new Date(to) }, REPORT_NOW)).toThrow(
      InvalidReportPeriodError,
    );
  });

  it('rejects a start after now when the end defaults to now', () => {
    // Act & Assert
    expect(() => resolvePeriod({ from: new Date('2026-12-02T00:00:00Z') }, REPORT_NOW)).toThrow(
      InvalidReportPeriodError,
    );
  });
});
