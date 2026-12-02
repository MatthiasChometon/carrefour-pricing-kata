import { parseArgs } from 'node:util';
import type { ExportRequest } from '../report/domain/export-request.type.ts';
import { InvalidExportArgumentError } from './invalid-export-argument.error.ts';

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real date written `YYYY-MM-DD`: 2026-02-30 does not survive the round trip. */
const isCalendarDay = (value: string): boolean =>
  CALENDAR_DAY.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

const calendarDayOption = (name: string, value: string | undefined): string | undefined => {
  if (value !== undefined && !isCalendarDay(value)) {
    throw new InvalidExportArgumentError(`--${name} must be a date like 2026-11-01, got ${value}`);
  }
  return value;
};

/** Node's own errors (an unknown option, a missing value) become refusals of the script. */
const parseOptions = (args: string[]): { from?: string; to?: string } => {
  try {
    return parseArgs({
      args,
      options: { from: { type: 'string' }, to: { type: 'string' } },
      strict: true,
    }).values;
  } catch (error) {
    throw new InvalidExportArgumentError(error instanceof Error ? error.message : String(error));
  }
};

/** `--from YYYY-MM-DD --to YYYY-MM-DD`, both optional, like the body of POST /reports/exports. */
export const parseExportArgs = (args: string[]): ExportRequest => {
  const values = parseOptions(args);
  const from = calendarDayOption('from', values.from);
  const to = calendarDayOption('to', values.to);
  return { ...(from !== undefined && { from }), ...(to !== undefined && { to }) };
};
