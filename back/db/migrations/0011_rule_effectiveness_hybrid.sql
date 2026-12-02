-- Rule effectiveness from the materialized view for the whole Paris days it holds, and live only
-- for what it cannot answer: the partial days at both ends of the period and the days since its
-- last refresh. A month then costs ~30 days x ~30 rules x 3 segments of pre-summed rows instead of
-- every line of the month (docs/sql-optimisation.md).
--
-- It works because every figure is additive over (Paris day, rule, segment): a receipt has one
-- sale instant, so one Paris day, and one segment. Summing the parts of a period counts each
-- line, unit, cent, receipt and eligible receipt exactly once; the average basket and the usage
-- rate are ratios, recomputed from the summed parts, never averaged.
--
-- Eligibility now follows when a rule was really in force (migration 0010): a receipt is eligible
-- to a rule when it was made in [greatest(valid_from, activated_at), least(valid_until,
-- archived_at)), to its segment when it has one and, when the rule has time windows, inside one of
-- them in Europe/Paris wall-clock time. That last part copies ruleInForceAt
-- (shared/infrastructure/database/rule-in-force-at.ts: starts_at inclusive, ends_at exclusive,
-- ISO weekday of the Paris date); the copy is guarded on both sides by "PgPricingRuleRepository
-- list keeps only the rules in force at the activeAt instant, Paris time windows included" and
-- "PgRuleReportReader counts as eligible only the receipts inside the Paris time windows of a
-- rule" (and the seeded check "applies time-windowed rules only inside their Europe/Paris
-- window").
--
-- Freshness: the view holds the sales recorded before its last refresh. Sales arrive at checkout
-- time, so the days before the refresh day are complete; a back-dated import must be followed by
-- POST /reports/refresh, or reports would miss it until the next refresh.

-- Per Paris day, rule and segment, over [p_from, p_to), live: what the rule did and how many
-- receipts were eligible to it. Rows exist for a rule that applied to a line or was in force.
create function rule_activity(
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
      exists (select from public.pricing_rule_time_window as w where w.pricing_rule_id = rule.id)
        as windowed
    from public.pricing_rule as rule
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
        select from public.pricing_rule_time_window as w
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

-- The daily view now keeps that grain, all time. Readers of one rule go through the unique index
-- (also required by refresh ... concurrently), reports over a period through the day index.
drop materialized view rule_daily_stats_mv;

create materialized view rule_daily_stats_mv as
select * from rule_activity('-infinity', 'infinity');

create unique index rule_daily_stats_mv_rule_day_segment_uq
  on rule_daily_stats_mv (pricing_rule_id, sales_day, segment_code);
create index rule_daily_stats_mv_day_idx on rule_daily_stats_mv (sales_day);

update materialized_view_refresh set refreshed_at = now()
where view_name = 'rule_daily_stats_mv';

-- The figures of rule_effectiveness, summing the view for the whole Paris days of the period
-- before the Paris day of its last refresh, and rule_activity live for the rest (both partial
-- ends and the days from the refresh day on). With p_live_only, everything is live.
-- Every argument is passed through as is (no subquery), so the wrappers below and this body are
-- inlined into the report query and planned with the actual period.
create function rule_effectiveness_summed(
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
            select (refresh.refreshed_at at time zone 'Europe/Paris')::date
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
  from pricing_rule as rule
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

-- What reports read: the view up to the Paris day of its last refresh, live after it.
create or replace function rule_effectiveness(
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
  select stats.*
  from rule_effectiveness_summed(p_period_from, p_period_to, p_segment, false) as stats
$$;

-- The same figures without the view: the reference the hybrid is tested against.
create function rule_effectiveness_live(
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
  select stats.*
  from rule_effectiveness_summed(p_period_from, p_period_to, p_segment, true) as stats
$$;
