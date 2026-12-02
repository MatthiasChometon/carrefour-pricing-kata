-- US2: how effective each pricing rule is. Every figure comes from sale_line_applied_rule
-- (ADR 0014), so a stacked line credits each rule with what it took off.
--
-- Definitions, per rule, over the sales of a half-open period [p_period_from, p_period_to),
-- optionally of one customer segment:
-- - lines, units: the lines the rule discounted and their quantities;
-- - revenue_cents: what those lines cost after every discount on them (a stacked line counts for
--   each of its rules, so revenues of several rules do not add up to the store revenue);
-- - discount_cents: what this rule alone took off;
-- - sales: receipts with at least one such line; average_basket_cents: their average total after
--   discounts, rounded half up to the cent (null without sales);
-- - eligible_sales: receipts of the period on which the rule could have applied: made while it
--   was valid, to its segment when it has one and, when it has time windows, inside one of them
--   in Europe/Paris wall-clock time (starts_at inclusive, ends_at exclusive: the semantics of
--   ruleInForceAt, shared/infrastructure/database/rule-in-force-at.ts);
-- - usage_rate = sales / eligible_sales, rounded to 4 decimals (0.1234 = 12.34 %), null when no
--   receipt was eligible.
-- Only active and archived rules whose validity overlaps the period are returned (a draft never
-- applied to a sale); rules never applied get zeros.
--
-- Cost follows the period (docs/sql-optimisation.md): the receipts come from sale_sold_at_idx,
-- their lines from sale_line_sale_idx.
create function rule_effectiveness(
  p_period_from timestamptz,
  p_period_to timestamptz,
  p_segment text default null
) returns table (
  pricing_rule_id bigint, lines bigint, units bigint, revenue_cents bigint, discount_cents bigint,
  sales bigint, average_basket_cents bigint, eligible_sales bigint, usage_rate numeric
)
language sql
stable
as $$
  with period_sale as materialized (
    select sale.id, sale.sold_at, sale.segment_code,
      extract(isodow from sale.sold_at at time zone 'Europe/Paris')::smallint as paris_weekday,
      (sale.sold_at at time zone 'Europe/Paris')::time as paris_time
    from sale
    where sale.sold_at >= p_period_from
      and sale.sold_at < p_period_to
      and (p_segment is null or sale.segment_code = p_segment)
  ),
  period_line as materialized (
    select line.id, line.sale_id, line.quantity, line.line_total_cents
    from period_sale
    join sale_line as line on line.sale_id = period_sale.id
  ),
  -- Rules with time windows, apart so that the whole-day count below stays memoized per rule.
  windowed_rule as (
    select distinct w.pricing_rule_id from pricing_rule_time_window as w
  ),
  sale_total as (
    select period_line.sale_id, sum(period_line.line_total_cents) as total_cents
    from period_line
    group by period_line.sale_id
  ),
  rule_line as materialized (
    select applied.pricing_rule_id, period_line.sale_id, period_line.quantity,
      period_line.line_total_cents, applied.discount_cents
    from period_line
    join sale_line_applied_rule as applied on applied.sale_line_id = period_line.id
  ),
  line_stats as (
    select rule_line.pricing_rule_id, count(*) as lines, sum(rule_line.quantity) as units,
      sum(rule_line.line_total_cents) as revenue_cents, sum(rule_line.discount_cents) as discount_cents
    from rule_line
    group by rule_line.pricing_rule_id
  ),
  sale_stats as (
    select rule_sale.pricing_rule_id, count(*) as sales, sum(sale_total.total_cents) as basket_cents
    from (select distinct rule_line.pricing_rule_id, rule_line.sale_id from rule_line) as rule_sale
    join sale_total on sale_total.sale_id = rule_sale.sale_id
    group by rule_sale.pricing_rule_id
  )
  select rule.id,
    coalesce(line_stats.lines, 0), coalesce(line_stats.units, 0),
    coalesce(line_stats.revenue_cents, 0), coalesce(line_stats.discount_cents, 0),
    coalesce(sale_stats.sales, 0),
    round(sale_stats.basket_cents::numeric / sale_stats.sales)::bigint,
    eligible.sales,
    round(coalesce(sale_stats.sales, 0)::numeric / nullif(eligible.sales, 0), 4)
  from pricing_rule as rule
  left join line_stats on line_stats.pricing_rule_id = rule.id
  left join sale_stats on sale_stats.pricing_rule_id = rule.id
  left join windowed_rule on windowed_rule.pricing_rule_id = rule.id
  cross join lateral (
    select count(*) as sales
    from period_sale
    where period_sale.sold_at >= rule.valid_from
      and (rule.valid_until is null or period_sale.sold_at < rule.valid_until)
      and (rule.segment_code is null or period_sale.segment_code = rule.segment_code)
  ) as all_day
  left join lateral (
    select count(distinct period_sale.id) as sales
    from pricing_rule_time_window as w
    join period_sale on period_sale.paris_weekday = w.iso_weekday
      and period_sale.paris_time >= w.starts_at
      and period_sale.paris_time < w.ends_at
    where w.pricing_rule_id = windowed_rule.pricing_rule_id
      and period_sale.sold_at >= rule.valid_from
      and (rule.valid_until is null or period_sale.sold_at < rule.valid_until)
      and (rule.segment_code is null or period_sale.segment_code = rule.segment_code)
  ) as in_window on windowed_rule.pricing_rule_id is not null
  cross join lateral (
    select case
      when windowed_rule.pricing_rule_id is null then all_day.sales
      else in_window.sales
    end as sales
  ) as eligible
  where rule.status <> 'draft'
    and rule.valid_from < p_period_to
    and (rule.valid_until is null or rule.valid_until > p_period_from)
$$;

-- The same figures over all time, with what identifies the rule.
create view pricing_rule_effectiveness_v as
select rule.id as pricing_rule_id, rule.name, rule.kind, rule.status, rule.segment_code,
  stats.lines, stats.units, stats.revenue_cents, stats.discount_cents, stats.sales,
  stats.average_basket_cents, stats.eligible_sales, stats.usage_rate
from rule_effectiveness('-infinity', 'infinity') as stats
join pricing_rule as rule on rule.id = stats.pricing_rule_id;

-- Daily trend per rule, by Europe/Paris calendar day. Only (day, rule) pairs with at least one
-- line exist: the API fills the other days with zeros.
create materialized view rule_daily_stats_mv as
select
  (sale.sold_at at time zone 'Europe/Paris')::date as sales_day,
  applied.pricing_rule_id,
  count(*) as lines,
  sum(line.quantity) as units,
  sum(line.line_total_cents) as revenue_cents,
  sum(applied.discount_cents) as discount_cents
from sale_line_applied_rule as applied
join sale_line as line on line.id = applied.sale_line_id
join sale on sale.id = line.sale_id
group by 1, 2;

-- Required by refresh ... concurrently, and serves the read of one rule over a range of days.
create unique index rule_daily_stats_mv_rule_day_uq on rule_daily_stats_mv (pricing_rule_id, sales_day);

-- When each materialized view was last refreshed, so the API can tell how fresh a report is.
create table materialized_view_refresh (
  view_name text primary key,
  refreshed_at timestamptz not null
);

insert into materialized_view_refresh (view_name, refreshed_at)
values ('rule_daily_stats_mv', now());

-- Refreshes without blocking readers (they keep the previous content until the swap) and
-- returns the instant the new content was read from, also recorded for the API.
create function refresh_rule_daily_stats() returns timestamptz
language plpgsql
as $$
declare
  started_at timestamptz := clock_timestamp();
begin
  refresh materialized view concurrently rule_daily_stats_mv;
  insert into materialized_view_refresh (view_name, refreshed_at)
  values ('rule_daily_stats_mv', started_at)
  on conflict (view_name) do update set refreshed_at = excluded.refreshed_at;
  return started_at;
end;
$$;

-- Uplift of a rule: revenue after discounts of every line of the products it targets (its
-- product, or every product of its category), sold to its segment when it has one, during
-- [p_period_from, p_period_to) against [p_reference_from, p_reference_to):
--   uplift_rate = (period_revenue - reference_revenue) / reference_revenue, 4 decimals,
-- null when the reference revenue is zero. It is a correlation, not a causal effect: season,
-- stock-outs or other rules on the same products move it too. The API checks that both periods
-- have the same length and do not overlap.
create function rule_uplift(
  p_rule_id bigint,
  p_period_from timestamptz,
  p_period_to timestamptz,
  p_reference_from timestamptz,
  p_reference_to timestamptz
) returns table (
  period_revenue_cents bigint,
  reference_revenue_cents bigint,
  uplift_rate numeric
)
language sql
stable
as $$
  with targeted_line as (
    select sale.sold_at, line.line_total_cents
    from pricing_rule as rule
    join product on product.id = rule.product_id or product.category_id = rule.category_id
    join sale_line as line on line.product_id = product.id
    join sale on sale.id = line.sale_id
    where rule.id = p_rule_id
      and (rule.segment_code is null or sale.segment_code = rule.segment_code)
      and (
        (sale.sold_at >= p_period_from and sale.sold_at < p_period_to)
        or (sale.sold_at >= p_reference_from and sale.sold_at < p_reference_to)
      )
  ),
  revenue as (
    select
      coalesce(sum(line_total_cents) filter (
        where sold_at >= p_period_from and sold_at < p_period_to
      ), 0) as period_cents,
      coalesce(sum(line_total_cents) filter (
        where sold_at >= p_reference_from and sold_at < p_reference_to
      ), 0) as reference_cents
    from targeted_line
  )
  select period_cents, reference_cents,
    round((period_cents - reference_cents)::numeric / nullif(reference_cents, 0), 4)
  from revenue
$$;
