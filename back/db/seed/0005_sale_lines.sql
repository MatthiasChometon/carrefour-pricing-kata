-- About 5 lines per receipt. Each line keeps the best active rule that matched at checkout:
-- target, segment, validity and Europe/Paris time window; highest priority, then biggest discount.
select setseed(0.0412);
set local max_parallel_workers_per_gather = 0;
set local work_mem = '64MB';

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

-- Active rules resolved per product once, so that the per-line lookup is a single index probe.
create temp table candidate_rule on commit drop as
select product.id as matched_product_id, rule.*
from pricing_rule as rule
join product on product.id = rule.product_id or product.category_id = rule.category_id
where rule.status = 'active';

create index on candidate_rule (matched_product_id);
analyze candidate_rule;

-- Bulk load: foreign keys are dropped, then re-added and validated in one pass instead of
-- 600,000 row-by-row trigger checks (the technique recommended by the PostgreSQL manual).
create temp table sale_line_foreign_key on commit drop as
select conname as name, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'sale_line'::regclass and contype = 'f';

do $$
declare
  foreign_key record;
begin
  for foreign_key in select name from sale_line_foreign_key loop
    execute format('alter table sale_line drop constraint %I', foreign_key.name);
  end loop;
end;
$$;

insert into sale_line (
  sale_id, product_id, quantity, unit_base_price_cents, discount_cents, pricing_rule_id
)
select
  line.sale_id,
  line.product_id,
  line.quantity,
  product.base_price_cents,
  coalesce(best_rule.discount_cents, 0),
  best_rule.id
from (
  select
    sale_id,
    line_number,
    product_id,
    case
      when quantity_draw < 0.62 then 1
      when quantity_draw < 0.85 then 2
      when quantity_draw < 0.95 then 3
      when quantity_draw < 0.985 then 4
      else 6
    end as quantity
  from drawn_line
) as line
join sale on sale.id = line.sale_id
join product on product.id = line.product_id
cross join lateral (
  select
    extract(isodow from sale.sold_at at time zone 'Europe/Paris') as iso_weekday,
    (sale.sold_at at time zone 'Europe/Paris')::time as wall_clock
) as local_time
left join lateral (
  select rule.id, discount.cents as discount_cents
  from candidate_rule as rule
  cross join lateral (
    select case rule.kind
      when 'percentage' then
        round(line.quantity * product.base_price_cents * rule.percentage_off / 100)::int
      when 'fixed_amount' then
        least(rule.amount_off_cents * line.quantity, line.quantity * product.base_price_cents)
      else
        line.quantity / (rule.buy_quantity + rule.get_quantity)
          * rule.get_quantity * product.base_price_cents
    end as cents
  ) as discount
  where rule.matched_product_id = line.product_id
    and (rule.segment_code is null or rule.segment_code = sale.segment_code)
    and sale.sold_at >= rule.valid_from
    and (rule.valid_until is null or sale.sold_at < rule.valid_until)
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
    and discount.cents > 0
  order by rule.priority desc, discount.cents desc, rule.id
  limit 1
) as best_rule on true
order by line.sale_id, line.line_number;

do $$
declare
  foreign_key record;
begin
  for foreign_key in select name, definition from sale_line_foreign_key loop
    execute format('alter table sale_line add constraint %I %s', foreign_key.name, foreign_key.definition);
  end loop;
end;
$$;
