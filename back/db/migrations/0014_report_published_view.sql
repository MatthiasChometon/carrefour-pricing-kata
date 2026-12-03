-- Report reads published views (ADR 0026, amending ADR 0023). Migration 0013 published the views
-- quote reads, and left report reading the pricing_rule, pricing_rule_time_window and product
-- tables as a named exception. This migration publishes the view report needs and redefines the
-- reporting SQL of migrations 0009, 0011 and 0012 over published views only. Those migrations are
-- released and never edited: every object keeps its name, signature and body, only the names of
-- the relations it reads change, so results and plans stay the same (PostgreSQL inlines a plain
-- view over one table into the calling query).
--
-- rule_daily_stats_mv is not recreated: it stores a call to rule_activity, which runs the new body
-- at its next refresh, with the same rows.

-- Owned by pricing-rule: every rule, drafts included, with what the reports read about it. A
-- report asked about a draft answers with zeros rather than "unknown rule", so nothing is filtered.
-- activated_at and archived_at say when a rule was really in force (migration 0010); product_id
-- and category_id say which products the uplift compares.
create view pricing_rule_reported as
select
  r.id,
  r.name,
  r.kind,
  r.status,
  r.segment_code,
  r.product_id,
  r.category_id,
  r.valid_from,
  r.valid_until,
  r.activated_at,
  r.archived_at
from pricing_rule r;

comment on view pricing_rule_reported is
  'Published by pricing-rule (ADR 0026): every rule, as the effectiveness reports read it.';

-- The time windows come from pricing_rule_offer_window (migration 0013): it already publishes the
-- windows of every rule, not only of the active ones.

-- From migration 0011: pricing_rule_reported and pricing_rule_offer_window in place of
-- pricing_rule and pricing_rule_time_window, still schema-qualified for the refresh.
create or replace function rule_activity(
  p_from timestamptz,
  p_to timestamptz,
  p_segment text default null
) returns table (
  sales_day date, pricing_rule_id bigint, segment_code text, lines bigint, units bigint,
  revenue_cents bigint, discount_cents bigint, sales bigint, basket_cents bigint,
  eligible_sales bigint
)
language sql
stable
-- Refreshing a materialized view runs its query with search_path = pg_catalog, pg_temp, hence
-- the schema-qualified tables. A `set search_path` clause would do too, but would stop PostgreSQL
-- from inlining the function into its caller, which then plans it blind to the period (a
-- refresh took 1.6 s instead of a few hundred milliseconds).
as $$
  with period_sale as materialized (
    select sale.id, sale.sold_at, sale.segment_code,
      (sale.sold_at at time zone 'Europe/Paris')::date as sales_day,
      extract(isodow from sale.sold_at at time zone 'Europe/Paris')::smallint as paris_weekday,
      (sale.sold_at at time zone 'Europe/Paris')::time as paris_time
    from public.sale as sale
    where sale.sold_at >= p_from
      and sale.sold_at < p_to
      and (p_segment is null or sale.segment_code = p_segment)
  ),
  period_line as materialized (
    select line.id, line.sale_id, line.quantity, line.line_total_cents
    from period_sale
    join public.sale_line as line on line.sale_id = period_sale.id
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
    join public.sale_line_applied_rule as applied on applied.sale_line_id = period_line.id
  ),
  line_stats as (
    select period_sale.sales_day, rule_line.pricing_rule_id, period_sale.segment_code,
      count(*) as lines, sum(rule_line.quantity) as units,
      sum(rule_line.line_total_cents) as revenue_cents,
      sum(rule_line.discount_cents) as discount_cents
    from rule_line
    join period_sale on period_sale.id = rule_line.sale_id
    group by 1, 2, 3
  ),
  sale_stats as (
    select period_sale.sales_day, rule_sale.pricing_rule_id, period_sale.segment_code,
      count(*) as sales, sum(sale_total.total_cents) as basket_cents
    from (select distinct rule_line.pricing_rule_id, rule_line.sale_id from rule_line) as rule_sale
    join sale_total on sale_total.sale_id = rule_sale.sale_id
    join period_sale on period_sale.id = rule_sale.sale_id
    group by 1, 2, 3
  ),
  in_force_rule as materialized (
    select rule.id, rule.segment_code,
      greatest(rule.valid_from, rule.activated_at) as in_force_from,
      least(coalesce(rule.valid_until, 'infinity'), coalesce(rule.archived_at, 'infinity'))
        as in_force_until,
      exists (select from public.pricing_rule_offer_window as w where w.pricing_rule_id = rule.id)
        as windowed
    from public.pricing_rule_reported as rule
    where rule.activated_at is not null
      and greatest(rule.valid_from, rule.activated_at)
        < least(coalesce(rule.valid_until, 'infinity'), coalesce(rule.archived_at, 'infinity'))
  ),
  -- Receipts per Paris day and segment, with the bounds of that day.
  day_receipts as (
    select period_sale.sales_day, period_sale.segment_code, count(*) as receipts,
      period_sale.sales_day::timestamp at time zone 'Europe/Paris' as day_from,
      (period_sale.sales_day + 1)::timestamp at time zone 'Europe/Paris' as day_to
    from period_sale
    group by period_sale.sales_day, period_sale.segment_code
  ),
  -- The Paris days a rule without time windows starts or stops within: the only days whose
  -- receipts must be checked one by one.
  boundary_day as (
    select rule.id, (rule.in_force_from at time zone 'Europe/Paris')::date as sales_day
    from in_force_rule as rule
    where not rule.windowed
    union
    select rule.id, (rule.in_force_until at time zone 'Europe/Paris')::date
    from in_force_rule as rule
    where not rule.windowed and rule.in_force_until < 'infinity'
  ),
  eligible_receipts as (
    -- Rules without time windows, in force the whole Paris day: all its receipts at once.
    select day.sales_day, rule.id as pricing_rule_id, day.segment_code, day.receipts
    from in_force_rule as rule
    join day_receipts as day on rule.in_force_from <= day.day_from
      and rule.in_force_until >= day.day_to
      and (rule.segment_code is null or day.segment_code = rule.segment_code)
    where not rule.windowed
    union all
    -- The same rules, on the day they start or stop: receipt by receipt.
    select period_sale.sales_day, rule.id, period_sale.segment_code, 1
    from boundary_day
    join in_force_rule as rule on rule.id = boundary_day.id
    join period_sale on period_sale.sales_day = boundary_day.sales_day
      and period_sale.sold_at >= rule.in_force_from
      and period_sale.sold_at < rule.in_force_until
      and (rule.segment_code is null or period_sale.segment_code = rule.segment_code)
    where not (
        rule.in_force_from <= period_sale.sales_day::timestamp at time zone 'Europe/Paris'
        and rule.in_force_until >= (period_sale.sales_day + 1)::timestamp at time zone 'Europe/Paris'
      )
    union all
    -- Rules with time windows: receipt by receipt, inside one of them in Paris wall-clock time.
    select period_sale.sales_day, rule.id, period_sale.segment_code, 1
    from in_force_rule as rule
    join period_sale on period_sale.sold_at >= rule.in_force_from
      and period_sale.sold_at < rule.in_force_until
      and (rule.segment_code is null or period_sale.segment_code = rule.segment_code)
    where rule.windowed
      and exists (
        select from public.pricing_rule_offer_window as w
        where w.pricing_rule_id = rule.id
          and w.iso_weekday = period_sale.paris_weekday
          and period_sale.paris_time >= w.starts_at
          and period_sale.paris_time < w.ends_at
      )
  ),
  eligible_stats as (
    select eligible_receipts.sales_day, eligible_receipts.pricing_rule_id,
      eligible_receipts.segment_code, sum(eligible_receipts.receipts)::bigint as eligible_sales
    from eligible_receipts
    group by 1, 2, 3
  )
  select sales_day, pricing_rule_id, segment_code,
    coalesce(line_stats.lines, 0), coalesce(line_stats.units, 0),
    coalesce(line_stats.revenue_cents, 0), coalesce(line_stats.discount_cents, 0),
    coalesce(sale_stats.sales, 0), coalesce(sale_stats.basket_cents, 0),
    coalesce(eligible_stats.eligible_sales, 0)
  from line_stats
  full join sale_stats using (sales_day, pricing_rule_id, segment_code)
  full join eligible_stats using (sales_day, pricing_rule_id, segment_code)
$$;

-- From migration 0012: pricing_rule_reported in place of pricing_rule.
create or replace function rule_effectiveness_summed(
  p_period_from timestamptz,
  p_period_to timestamptz,
  p_segment text,
  p_live_only boolean
) returns table (
  pricing_rule_id bigint, lines bigint, units bigint, revenue_cents bigint, discount_cents bigint,
  sales bigint, average_basket_cents bigint, eligible_sales bigint, usage_rate numeric
)
language sql
stable
as $$
  with paris_day as (
    select
      (p_period_from at time zone 'Europe/Paris')::date as first_touched,
      (p_period_to at time zone 'Europe/Paris')::date as last_touched,
      case
        when p_live_only then '-infinity'::date
        else coalesce(
          (
            select ((refresh.refreshed_at - interval '15 minutes') at time zone 'Europe/Paris')::date
            from materialized_view_refresh as refresh
            where refresh.view_name = 'rule_daily_stats_mv'
          ),
          '-infinity'
        )
      end as view_until
  ),
  -- The whole Paris days of the period the view can answer: [first_day, end_day).
  view_span as (
    select
      case
        when paris_day.first_touched::timestamp at time zone 'Europe/Paris' = p_period_from
          then paris_day.first_touched
        else paris_day.first_touched + 1
      end as first_day,
      least(paris_day.last_touched, paris_day.view_until) as end_day
    from paris_day
  ),
  live_range as (
    select p_period_from as from_at, p_period_to as to_at
    from view_span where view_span.first_day >= view_span.end_day
    union all
    select p_period_from, view_span.first_day::timestamp at time zone 'Europe/Paris'
    from view_span where view_span.first_day < view_span.end_day
    union all
    select view_span.end_day::timestamp at time zone 'Europe/Paris', p_period_to
    from view_span where view_span.first_day < view_span.end_day
  ),
  part as (
    select stats.pricing_rule_id, stats.lines, stats.units, stats.revenue_cents,
      stats.discount_cents, stats.sales, stats.basket_cents, stats.eligible_sales
    from view_span
    join rule_daily_stats_mv as stats on stats.sales_day >= view_span.first_day
      and stats.sales_day < view_span.end_day
    where p_segment is null or stats.segment_code = p_segment
    union all
    select live.pricing_rule_id, live.lines, live.units, live.revenue_cents,
      live.discount_cents, live.sales, live.basket_cents, live.eligible_sales
    from live_range
    cross join lateral rule_activity(live_range.from_at, live_range.to_at, p_segment) as live
    where live_range.from_at < live_range.to_at
  ),
  total as (
    select part.pricing_rule_id, sum(part.lines) as lines, sum(part.units) as units,
      sum(part.revenue_cents) as revenue_cents, sum(part.discount_cents) as discount_cents,
      sum(part.sales) as sales, sum(part.basket_cents) as basket_cents,
      sum(part.eligible_sales) as eligible_sales
    from part
    group by part.pricing_rule_id
  )
  select rule.id,
    coalesce(total.lines, 0)::bigint, coalesce(total.units, 0)::bigint,
    coalesce(total.revenue_cents, 0)::bigint, coalesce(total.discount_cents, 0)::bigint,
    coalesce(total.sales, 0)::bigint,
    round(total.basket_cents / nullif(total.sales, 0))::bigint,
    coalesce(total.eligible_sales, 0)::bigint,
    round(coalesce(total.sales, 0) / nullif(total.eligible_sales, 0), 4)
  from pricing_rule_reported as rule
  left join total on total.pricing_rule_id = rule.id
  -- Rules in force at some instant of the period; a rule never in force in it is left out,
  -- unless some line of the period says otherwise.
  where (
      rule.activated_at is not null
      and greatest(rule.valid_from, rule.activated_at) < p_period_to
      and least(coalesce(rule.valid_until, 'infinity'), coalesce(rule.archived_at, 'infinity'))
        > greatest(p_period_from, greatest(rule.valid_from, rule.activated_at))
    )
    or total.lines > 0
$$;

-- From migration 0009: pricing_rule_reported and catalog_product in place of pricing_rule and
-- product.
create or replace function rule_uplift(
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
    from pricing_rule_reported as rule
    join catalog_product as product
      on product.id = rule.product_id or product.category_id = rule.category_id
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

-- From migration 0009: pricing_rule_reported in place of pricing_rule.
create or replace view pricing_rule_effectiveness_v as
select rule.id as pricing_rule_id, rule.name, rule.kind, rule.status, rule.segment_code,
  stats.lines, stats.units, stats.revenue_cents, stats.discount_cents, stats.sales,
  stats.average_basket_cents, stats.eligible_sales, stats.usage_rate
from rule_effectiveness('-infinity', 'infinity') as stats
join pricing_rule_reported as rule on rule.id = stats.pricing_rule_id;
