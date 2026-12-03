import type { HistoryAction, HistorySubject } from './history-entry-kind.ts';

/** A field value as the rule shows it: an instant in ISO 8601 UTC, a time of day as HH:MM. */
export type HistoryValue = string | number | boolean | null;

/** One field an entry changed, by its API name, `null` on the side where it had no value. */
export type FieldChange = { field: string; from: HistoryValue; to: HistoryValue };

/**
 * One write to a rule or to one of its time windows, as the audit trail recorded it. `actor` is
 * the id of the user who made it, or the script that did (`seed`); `null` when none was named.
 */
export type RuleHistoryEntry = {
  at: Date;
  actor: string | null;
  action: HistoryAction;
  subject: HistorySubject;
  changes: FieldChange[];
};
