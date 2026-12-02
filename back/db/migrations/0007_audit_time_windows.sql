-- A rule's time windows are part of what it means, so their changes are audited too. They have no
-- id of their own: the trigger names the column that identifies the audited row (here the rule),
-- so a rule's history is read with one (table_name, row_id) lookup per table.
create or replace function audit_row_change() returns trigger
language plpgsql
as $$
declare
  changed_row jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  row_id_column text := case when tg_nargs > 0 then tg_argv[0] else 'id' end;
begin
  insert into audit_log (table_name, row_id, action, actor, before, after)
  values (
    tg_table_name,
    (changed_row ->> row_id_column)::bigint,
    tg_op,
    nullif(current_setting('oneprice.actor', true), ''),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end;
$$;

create trigger pricing_rule_time_window_audit_trg
after insert or update or delete on pricing_rule_time_window
for each row execute function audit_row_change('pricing_rule_id');
