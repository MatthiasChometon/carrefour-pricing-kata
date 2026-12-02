-- About 5 lines per receipt, each priced like POST /quotes would have priced it (ADR 0013): the
-- rules in force at checkout (target, segment, validity cut to activated_at and archived_at,
-- Europe/Paris time window) are ranked, and the outcome kept is a non-stackable rule alone or the
-- chain of the stackable ones.
-- Every applied rule is recorded in sale_line_applied_rule with what it took off (ADR 0014).
select setseed(0.0412);
set local max_parallel_workers_per_gather = 0;
set local work_mem = '64MB';

-- What one rule takes off a line whose amount still to pay is amount_left (ADR 0013): half up
-- in basis points for a percentage, never more than what is left.
create or replace function pg_temp.rule_discount_cents(
  kind pricing_rule_kind,
  percentage_off numeric,
  amount_off_cents integer,
  buy_quantity smallint,
  get_quantity smallint,
  quantity integer,
  unit_price_cents integer,
  amount_left bigint
) returns bigint
language sql
immutable
as $$
  select least(amount_left, case kind
    when 'percentage' then (amount_left * (percentage_off * 100)::bigint + 5000) / 10000
    when 'fixed_amount' then amount_off_cents::bigint * quantity
    else (quantity / (buy_quantity + get_quantity))::bigint * get_quantity * unit_price_cents
  end)
$$;

-- random() is drawn over fenced, ordered subqueries (offset 0) so the values never depend on the plan.
create temp table drawn_line on commit drop as
select
  sale_id,
  line_number,
  1 + (floor(power(random(), 1.6) * (select count(*) from product))::int * 7919)
    % (select count(*) from product)::int as product_id,
  random() as quantity_draw
from (
  select receipt.id as sale_id, line_number
  from (
    select id, 1 + floor(random() * 9)::int as line_count
    from (select id from sale order by id offset 0) as ordered_sale
    offset 0
  ) as receipt
  cross join lateral generate_series(1, receipt.line_count) as line_number
  order by receipt.id, line_number
  offset 0
) as line_slot;

-- Line ids are given here (the table was truncated with restart identity), so that the applied
-- rules can refer to their line before it is inserted.
create temp table priced_line on commit drop as
select
  row_number() over (order by drawn.sale_id, drawn.line_number) as line_id,
  drawn.sale_id,
  drawn.product_id,
  case
    when drawn.quantity_draw < 0.62 then 1
    when drawn.quantity_draw < 0.85 then 2
    when drawn.quantity_draw < 0.95 then 3
    when drawn.quantity_draw < 0.985 then 4
    else 6
  end as quantity,
  product.base_price_cents as unit_price_cents,
  sale.sold_at,
  sale.segment_code
from drawn_line as drawn
join sale on sale.id = drawn.sale_id
join product on product.id = drawn.product_id;

-- Rules that ever were in force resolved per product once, so that the per-line lookup is a single
-- index probe; in_force_from/in_force_until is the validity cut to when the rule really ran.
create temp table candidate_rule on commit drop as
select
  product.id as matched_product_id,
  greatest(rule.valid_from, rule.activated_at) as in_force_from,
  least(
    coalesce(rule.valid_until, 'infinity'), coalesce(rule.archived_at, 'infinity')
  ) as in_force_until,
  rule.*
from pricing_rule as rule
join product on product.id = rule.product_id or product.category_id = rule.category_id
where rule.activated_at is not null;

create index on candidate_rule (matched_product_id);
analyze candidate_rule;

-- Contenders: the rules in force that take something off the whole line, in rank order.
create temp table contender on commit drop as
select
  line.line_id,
  line.quantity,
  line.unit_price_cents,
  rule.id as rule_id,
  rule.priority,
  rule.stackable,
  rule.kind,
  rule.percentage_off,
  rule.amount_off_cents,
  rule.buy_quantity,
  rule.get_quantity,
  whole_line.cents as discount_cents,
  row_number() over (
    partition by line.line_id order by rule.priority desc, whole_line.cents desc, rule.id
  ) as contender_rank,
  row_number() over (
    partition by line.line_id, rule.stackable
    order by rule.priority desc, whole_line.cents desc, rule.id
  ) as rank_among_same_stacking
from priced_line as line
cross join lateral (
  select
    extract(isodow from line.sold_at at time zone 'Europe/Paris') as iso_weekday,
    (line.sold_at at time zone 'Europe/Paris')::time as wall_clock
) as local_time
join candidate_rule as rule on rule.matched_product_id = line.product_id
cross join lateral (
  select pg_temp.rule_discount_cents(
    rule.kind, rule.percentage_off, rule.amount_off_cents, rule.buy_quantity, rule.get_quantity,
    line.quantity, line.unit_price_cents, line.quantity::bigint * line.unit_price_cents
  ) as cents
) as whole_line
where (rule.segment_code is null or rule.segment_code = line.segment_code)
  and line.sold_at >= rule.in_force_from
  and line.sold_at < rule.in_force_until
  and (
    not exists (
      select from pricing_rule_time_window as time_window
      where time_window.pricing_rule_id = rule.id
    )
    or exists (
      select from pricing_rule_time_window as time_window
      where time_window.pricing_rule_id = rule.id
        and time_window.iso_weekday = local_time.iso_weekday
        and local_time.wall_clock >= time_window.starts_at
        and local_time.wall_clock < time_window.ends_at
    )
  )
  and whole_line.cents > 0;

-- The chain of the stackable contenders, each on the amount the previous ones left.
create temp table chain_link on commit drop as
with recursive stack_member as (
  select contender.*, rank_among_same_stacking as chain_position
  from contender
  where stackable
),
link as (
  select
    member.line_id,
    member.chain_position,
    member.rule_id,
    taken.cents as discount_cents,
    member.quantity::bigint * member.unit_price_cents - taken.cents as amount_left
  from stack_member as member
  cross join lateral (
    select pg_temp.rule_discount_cents(
      member.kind, member.percentage_off, member.amount_off_cents, member.buy_quantity,
      member.get_quantity, member.quantity, member.unit_price_cents,
      member.quantity::bigint * member.unit_price_cents
    ) as cents
  ) as taken
  where member.chain_position = 1
  union all
  select
    member.line_id,
    member.chain_position,
    member.rule_id,
    taken.cents,
    link.amount_left - taken.cents
  from link
  join stack_member as member
    on member.line_id = link.line_id and member.chain_position = link.chain_position + 1
  cross join lateral (
    select pg_temp.rule_discount_cents(
      member.kind, member.percentage_off, member.amount_off_cents, member.buy_quantity,
      member.get_quantity, member.quantity, member.unit_price_cents, link.amount_left
    ) as cents
  ) as taken
)
select line_id, chain_position, rule_id, discount_cents
from link
where discount_cents > 0;

-- The outcome kept per line: highest leader priority, then largest total, then lowest leader id.
create temp table chosen_outcome on commit drop as
select distinct on (line_id) line_id, is_chain, leader_id, total_cents
from (
  select line_id, false as is_chain, rule_id as leader_id, priority, discount_cents as total_cents
  from contender
  where not stackable
  union all
  select contender.line_id, true, contender.rule_id, contender.priority, chain.total_cents
  from contender
  join (
    select line_id, sum(discount_cents) as total_cents
    from chain_link
    group by line_id
  ) as chain on chain.line_id = contender.line_id
  where contender.stackable and contender.rank_among_same_stacking = 1
) as outcome
order by line_id, priority desc, total_cents desc, leader_id;

create temp table applied_rule on commit drop as
select line_id, leader_id as rule_id, 1 as rank, total_cents as discount_cents
from chosen_outcome
where not is_chain
union all
select chain.line_id, chain.rule_id,
  row_number() over (partition by chain.line_id order by chain.chain_position),
  chain.discount_cents
from chain_link as chain
join chosen_outcome as outcome on outcome.line_id = chain.line_id and outcome.is_chain;

-- Bulk load: foreign keys are dropped, then re-added and validated in one pass instead of
-- 700,000 row-by-row trigger checks (the technique recommended by the PostgreSQL manual).
create temp table bulk_foreign_key on commit drop as
select conrelid::regclass::text as table_name, conname as name,
  pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid in ('sale_line'::regclass, 'sale_line_applied_rule'::regclass) and contype = 'f';

do $$
declare
  foreign_key record;
begin
  for foreign_key in select table_name, name from bulk_foreign_key loop
    execute format('alter table %I drop constraint %I', foreign_key.table_name, foreign_key.name);
  end loop;
end;
$$;

-- Same for the deferred check that a line discount is the sum of its applied rules (migration
-- 0008): disabled for the load, then verified for every line at once below.
alter table sale_line disable trigger sale_line_applied_discount_insert_trg;
alter table sale_line_applied_rule disable trigger sale_line_applied_discount_rule_trg;

insert into sale_line (
  id, sale_id, product_id, quantity, unit_base_price_cents, discount_cents
)
overriding system value
select
  line.line_id,
  line.sale_id,
  line.product_id,
  line.quantity,
  line.unit_price_cents,
  coalesce(outcome.total_cents, 0)
from priced_line as line
left join chosen_outcome as outcome on outcome.line_id = line.line_id
order by line.line_id;

select setval(pg_get_serial_sequence('sale_line', 'id'), (select max(id) from sale_line));

insert into sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)
select line_id, rule_id, rank, discount_cents
from applied_rule
order by line_id, rank;

do $$
declare
  foreign_key record;
begin
  for foreign_key in select table_name, name, definition from bulk_foreign_key loop
    execute format(
      'alter table %I add constraint %I %s',
      foreign_key.table_name, foreign_key.name, foreign_key.definition
    );
  end loop;
end;
$$;

do $$
declare
  mismatched_line_id bigint;
begin
  select line.id into mismatched_line_id
  from sale_line as line
  left join (
    select sale_line_id, sum(discount_cents) as discount_cents
    from sale_line_applied_rule
    group by sale_line_id
  ) as applied on applied.sale_line_id = line.id
  where line.discount_cents <> coalesce(applied.discount_cents, 0)
  limit 1;
  if found then
    raise exception 'sale line % has a discount that is not the sum of its applied rules',
      mismatched_line_id using errcode = 'check_violation';
  end if;
end;
$$;

alter table sale_line enable trigger sale_line_applied_discount_insert_trg;
alter table sale_line_applied_rule enable trigger sale_line_applied_discount_rule_trg;
