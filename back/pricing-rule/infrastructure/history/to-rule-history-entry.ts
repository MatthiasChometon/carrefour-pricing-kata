import type { HistoryAction, HistorySubject } from '../../domain/history/history-entry-kind.ts';
import type {
  FieldChange,
  HistoryValue,
  RuleHistoryEntry,
} from '../../domain/history/rule-history-entry.type.ts';
import { RULE_FIELDS, TIME_WINDOW_FIELDS, type AuditedField } from './audited-fields.ts';
import type { AuditRow } from './rule-history-row.type.ts';

const SUBJECTS: Readonly<Record<string, HistorySubject>> = {
  pricing_rule: 'rule',
  pricing_rule_time_window: 'time_window',
};

const ACTIONS: Readonly<Record<string, HistoryAction>> = {
  INSERT: 'created',
  UPDATE: 'updated',
  DELETE: 'deleted',
};

/**
 * An audit row as an entry: the fields whose value differs between `before` and `after`. A
 * creation shows the fields it set, a deletion those the row had, an update those it changed.
 */
export const toRuleHistoryEntry = (row: AuditRow): RuleHistoryEntry => {
  const subject = known(SUBJECTS, row.table_name, 'table_name');
  return {
    at: new Date(row.occurred_at),
    actor: row.actor,
    action: known(ACTIONS, row.action, 'action'),
    subject,
    changes: changesOf(row, subject === 'rule' ? RULE_FIELDS : TIME_WINDOW_FIELDS),
  };
};

const changesOf = (
  { before, after }: AuditRow,
  fields: ReadonlyMap<string, AuditedField>,
): FieldChange[] =>
  [...fields].flatMap(([column, { field, value }]) => {
    const from = historyValue(value(before?.[column] ?? null), column);
    const to = historyValue(value(after?.[column] ?? null), column);
    return from === to ? [] : [{ field, from, to }];
  });

const historyValue = (value: unknown, column: string): HistoryValue => {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  throw new Error(`Audited column "${column}" holds a ${typeof value}, not a plain value.`);
};

const known = <T>(values: Readonly<Record<string, T>>, stored: string, column: string): T => {
  const value = values[stored];
  if (value === undefined) {
    throw new Error(`Unexpected ${column} "${stored}" in the audit trail of a rule.`);
  }
  return value;
};
