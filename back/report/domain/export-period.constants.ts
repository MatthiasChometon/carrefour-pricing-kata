/**
 * Longest export: a month. The BigQuery adapter runs one load job per day, and a table accepts
 * 1,500 of them a day: a month leaves room for dozens of re-exports.
 */
export const MAX_EXPORT_DAYS = 31;
