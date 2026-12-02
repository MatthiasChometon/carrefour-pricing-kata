-- The engine may apply several stackable rules to one line (ADR 0013): each applied rule gets its
-- own row with what it took off, in application order. sale_line.discount_cents stays the line
-- total (the sum of these rows); the single-rule column goes (ADR 0014).
create table sale_line_applied_rule (
  sale_line_id bigint not null,
  pricing_rule_id bigint not null,
  rank smallint not null,
  discount_cents integer not null,
  constraint sale_line_applied_rule_pk primary key (sale_line_id, pricing_rule_id),
  constraint sale_line_applied_rule_rank_uq unique (sale_line_id, rank),
  constraint sale_line_applied_rule_line_fk foreign key (sale_line_id)
    references sale_line (id) on delete cascade,
  constraint sale_line_applied_rule_rule_fk foreign key (pricing_rule_id)
    references pricing_rule (id),
  constraint sale_line_applied_rule_rank_ck check (rank between 1 and 100),
  constraint sale_line_applied_rule_discount_ck check (discount_cents > 0)
);

-- Serves: per-rule reports and the "never sold" delete guard (ADR 0012), index-only for both.
create index sale_line_applied_rule_rule_idx
  on sale_line_applied_rule (pricing_rule_id, sale_line_id) include (discount_cents);

-- Backfill: the single rule a line recorded took the whole line discount. A line with a rule but
-- no discount breaks the discount check and aborts the migration rather than being dropped.
insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
select id, pricing_rule_id, 1, discount_cents
from sale_line
where pricing_rule_id is not null
order by id;

-- Drops sale_line_rule_fk and sale_line_rule_idx with it.
alter table sale_line drop column pricing_rule_id;

-- sale_line.discount_cents is the sum of what its applied rules took off (0 without any). The
-- check runs at commit (deferred), once a line and its applied rules are all written, whatever
-- the order of the inserts. A line deleted with its rules has nothing left to check.
create function check_sale_line_applied_discount() returns trigger
language plpgsql
as $$
declare
  line_ids bigint[];
  checked_line_id bigint;
  line_discount integer;
  applied_discount bigint;
begin
  if tg_table_name = 'sale_line' then
    line_ids := array[new.id];
  elsif tg_op = 'INSERT' then
    line_ids := array[new.sale_line_id];
  elsif tg_op = 'DELETE' then
    line_ids := array[old.sale_line_id];
  else
    line_ids := array[new.sale_line_id, old.sale_line_id];
  end if;
  for checked_line_id in select distinct line_id from unnest(line_ids) as line_id loop
    select discount_cents into line_discount from sale_line where id = checked_line_id;
    continue when not found;
    select coalesce(sum(discount_cents), 0) into applied_discount
    from sale_line_applied_rule
    where sale_line_id = checked_line_id;
    if applied_discount <> line_discount then
      raise exception 'sale line % has a discount of % cents but its applied rules took off % cents',
        checked_line_id, line_discount, applied_discount
        using errcode = 'check_violation', constraint = 'sale_line_applied_discount_ck';
    end if;
  end loop;
  return null;
end;
$$;

-- A line without discount has nothing to match at insert; a later applied rule fires its own.
create constraint trigger sale_line_applied_discount_insert_trg
  after insert on sale_line
  deferrable initially deferred
  for each row when (new.discount_cents <> 0)
  execute function check_sale_line_applied_discount();

create constraint trigger sale_line_applied_discount_update_trg
  after update of discount_cents on sale_line
  deferrable initially deferred
  for each row when (old.discount_cents <> new.discount_cents)
  execute function check_sale_line_applied_discount();

create constraint trigger sale_line_applied_discount_rule_trg
  after insert or update or delete on sale_line_applied_rule
  deferrable initially deferred
  for each row
  execute function check_sale_line_applied_discount();
