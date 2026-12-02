import { MAX_EXPORT_DAYS } from '../../domain/export/export-period.constants.ts';
import { MAX_PERIOD_DAYS } from '../../domain/period/report-period.constants.ts';
import { MAX_TOP_LIMIT, MIN_TOP_LIMIT } from '../../domain/ranking/ranking-defaults.constants.ts';

/** The 400 answers the OpenAPI document lists, written from the limits the domain enforces. */
export const PERIOD_PROBLEMS = `Invalid date, \`from\` not before \`to\`, or a period over ${MAX_PERIOD_DAYS} days.`;

export const DAILY_STATS_PROBLEMS = `Invalid id or date, \`from\` not before \`to\`, or more than ${MAX_PERIOD_DAYS} days.`;

export const TOP_RULES_PROBLEMS = `${PERIOD_PROBLEMS} Or an unknown metric, or a limit out of ${MIN_TOP_LIMIT}..${MAX_TOP_LIMIT}.`;

export const EXPORT_PROBLEMS = `Invalid date, \`from\` not before \`to\`, or more than ${MAX_EXPORT_DAYS} days.`;
