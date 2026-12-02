import { describe, expect, it } from 'vitest';
import { parseExportArgs } from './parse-export-args.ts';

describe('parseExportArgs', () => {
  it('reads both bounds', () => {
    // Act
    const request = parseExportArgs(['--from', '2026-11-01', '--to', '2026-11-08']);

    // Assert
    expect(request).toEqual({ from: '2026-11-01', to: '2026-11-08' });
  });

  it('leaves the missing bounds to the defaults of the use case', () => {
    // Act
    const request = parseExportArgs([]);

    // Assert
    expect(request).toEqual({});
  });

  it.each(['2026-02-30', '01/11/2026', '2026-11-1'])('refuses %s', (day) => {
    // Act
    const parsing = (): unknown => parseExportArgs(['--from', day]);

    // Assert
    expect(parsing).toThrow(/--from must be a date like 2026-11-01/);
  });

  it('refuses an unknown option', () => {
    // Act
    const parsing = (): unknown => parseExportArgs(['--days', '3']);

    // Assert
    expect(parsing).toThrow(/days/);
  });
});
