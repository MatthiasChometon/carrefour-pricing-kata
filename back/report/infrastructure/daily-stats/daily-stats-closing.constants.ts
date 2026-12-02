/**
 * How long after a Paris midnight a refresh must start for the day before to be closed: no
 * checkout transaction lasts that long, so every sale stamped before then is in the snapshot.
 * The same interval as rule_effectiveness_summed (migration 0012), so that the export and the
 * hybrid report agree on which days the view holds whole.
 */
export const CLOSING_DELAY = '15 minutes';

/** The time zone of the calendar days of the reports, as in migrations 0009 to 0012. */
export const REPORT_TIME_ZONE = 'Europe/Paris';
