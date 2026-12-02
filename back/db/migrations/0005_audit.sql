create table audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id bigint not null,
  action text not null,
  actor text,
  before jsonb,
  after jsonb,
  occurred_at timestamptz not null default now(),
  constraint audit_log_action_ck check (action in ('INSERT', 'UPDATE', 'DELETE'))
);

-- Serves: the change history of one row, newest first.
create index audit_log_row_idx on audit_log (table_name, row_id, occurred_at desc);

create function audit_row_change() returns trigger
language plpgsql
as $$
declare
  changed_row jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into audit_log (table_name, row_id, action, actor, before, after)
  values (
    tg_table_name,
    (changed_row ->> 'id')::bigint,
    tg_op,
    nullif(current_setting('oneprice.actor', true), ''),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end;
$$;

create trigger pricing_rule_audit_trg
after insert or update or delete on pricing_rule
for each row execute function audit_row_change();

create function touch_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger pricing_rule_touch_updated_at_trg
before update on pricing_rule
for each row execute function touch_updated_at();
