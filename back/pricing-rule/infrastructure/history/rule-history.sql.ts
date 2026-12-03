/** The audited tables keyed by a rule id: the rule (`id`) and its time windows (migration 0007). */
const RULE_AUDIT = `
  from audit_log a
  where a.table_name in ('pricing_rule', 'pricing_rule_time_window') and a.row_id = $1`;

/**
 * One page of the history of a rule in one round trip, always one row. `$1` the rule id, `$2` the
 * page size, `$3` the offset. Both tables are read through `audit_log_row_idx`; entries written by
 * one transaction share `occurred_at` and keep the order they were written in (`id`).
 * `rule_exists` and `total` tell a deleted draft, whose history stays, from a rule that never was.
 */
export const RULE_HISTORY_QUERY = `
  select
    exists (select from pricing_rule r where r.id = $1) as rule_exists,
    (select count(*) ${RULE_AUDIT}) as total,
    coalesce(
      (select json_agg(entry order by entry.occurred_at desc, entry.id desc)
       from (
         select a.id, a.table_name, a.action, a.actor, a.before, a.after, a.occurred_at
         ${RULE_AUDIT}
         order by a.occurred_at desc, a.id desc
         limit $2 offset $3
       ) entry),
      '[]'
    ) as entries`;
