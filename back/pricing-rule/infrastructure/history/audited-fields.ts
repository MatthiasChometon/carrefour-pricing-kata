import { WRITTEN_COLUMNS } from '../rows/pricing-rule-columns.ts';

export type AuditedField = { field: string; value: (stored: unknown) => unknown };

const asIs = (stored: unknown): unknown => stored;

/** `to_jsonb` writes an instant with the offset of the session: shown in ISO 8601 UTC. */
const asInstant = (stored: unknown): unknown =>
  typeof stored === 'string' ? new Date(stored).toISOString() : stored;

/** `to_jsonb` writes a time as HH:MM:SS: shown as HH:MM, like the rule (`24:00` kept). */
const asTimeOfDay = (stored: unknown): unknown =>
  typeof stored === 'string' ? stored.slice(0, 5) : stored;

const camelCase = (column: string): string =>
  column.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

const fieldsOf = (
  columns: readonly string[],
  values: Readonly<Record<string, AuditedField['value']>>,
): ReadonlyMap<string, AuditedField> =>
  new Map(
    columns.map((column) => [column, { field: camelCase(column), value: values[column] ?? asIs }]),
  );

/**
 * The columns a history shows, in the order of the rule, with their API name. The rule shows what
 * a manager writes (`WRITTEN_COLUMNS`), so the history cannot drift from it; the columns the store
 * sets (id, version, created_at, updated_at, activated_at, archived_at) change with every write
 * or only repeat the status and the instant of the entry: they are left out.
 */
export const RULE_FIELDS = fieldsOf(Object.keys(WRITTEN_COLUMNS), {
  valid_from: asInstant,
  valid_until: asInstant,
});

/** A time window shows its weekday and hours; `pricing_rule_id` is the rule the history is of. */
export const TIME_WINDOW_FIELDS = fieldsOf(['iso_weekday', 'starts_at', 'ends_at'], {
  starts_at: asTimeOfDay,
  ends_at: asTimeOfDay,
});
