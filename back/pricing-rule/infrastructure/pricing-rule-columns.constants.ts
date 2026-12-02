/**
 * The select list of a rule row, its time windows aggregated in the order the domain keeps them.
 * `left(time::text, 5)` gives `HH:MM` and keeps `24:00`.
 */
export const PRICING_RULE_COLUMNS = `
  r.id, r.name, r.description, r.kind, r.percentage_off, r.amount_off_cents, r.buy_quantity,
  r.get_quantity, r.product_id, r.category_id, r.segment_code, r.valid_from, r.valid_until,
  r.priority, r.stackable, r.status, r.version, r.created_at, r.updated_at,
  coalesce(
    (select json_agg(
        json_build_object(
          'isoWeekday', w.iso_weekday,
          'startsAt', left(w.starts_at::text, 5),
          'endsAt', left(w.ends_at::text, 5)
        ) order by w.iso_weekday, w.starts_at)
     from pricing_rule_time_window w
     where w.pricing_rule_id = r.id),
    '[]'
  ) as windows`;
