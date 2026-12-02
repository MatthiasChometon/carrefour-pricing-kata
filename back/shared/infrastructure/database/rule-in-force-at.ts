const PARIS = `'Europe/Paris'`;

/**
 * SQL predicate: the pricing rule aliased `rule` is in force at `instant` (a placeholder or an
 * expression castable to `timestamptz`). In force means active, inside its half-open validity
 * period `[valid_from, valid_until)` and, when it has time windows, inside one of them, read in
 * Europe/Paris wall-clock time (`starts_at` inclusive, `ends_at` exclusive).
 *
 * The rule list (`activeAt` filter) and the price engine (`POST /quotes`) both use this one
 * predicate, so that "in force" can never mean two different things.
 */
export const ruleInForceAt = (rule: string, instant: string): string => `(
    ${rule}.status = 'active'
    and ${rule}.valid_from <= ${instant}::timestamptz
    and (${rule}.valid_until is null or ${rule}.valid_until > ${instant}::timestamptz)
    and (
      not exists (select 1 from pricing_rule_time_window w where w.pricing_rule_id = ${rule}.id)
      or exists (
        select 1 from pricing_rule_time_window w
        where w.pricing_rule_id = ${rule}.id
          and w.iso_weekday = extract(isodow from ${instant}::timestamptz at time zone ${PARIS})::smallint
          and w.starts_at <= (${instant}::timestamptz at time zone ${PARIS})::time
          and w.ends_at > (${instant}::timestamptz at time zone ${PARIS})::time
      )
    )
  )`;
