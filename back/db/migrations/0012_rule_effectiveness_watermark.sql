-- The view of 0011 answers the whole Paris days before the Paris day of its last refresh. That
-- watermark trusted every sale of an earlier day to be committed before the refresh snapshot.
-- It is not: a checkout transaction that stamps sold_at at 23:59:58 and commits after a refresh
-- started at 00:00:03 lands on the previous Paris day but outside the view, and no live part
-- read that day, so reports missed it until the next refresh. The watermark now stops at the
-- Paris day of refreshed_at - 15 minutes: a sale stamped before that instant must have committed
-- before the snapshot (no checkout transaction lasts 15 minutes; statement_timeout is far
-- shorter), and the later days are read live. The price is that a refresh in the first quarter
-- of an hour after Paris midnight leaves one more day live (~200 receipts on the seed, ~15 ms).
-- Guarded by "PgRuleReportReader view for whole days, live for the rest counts a sale committed
-- after the refresh on the day before it".
--
-- Known limit of the 0010 backfill, unchanged here: an active rule without any audit row gets
-- activated_at = created_at, but an ARCHIVED rule without audit row that no line ever applied is
-- taken as archived from draft (activated_at null), so it reports 0 eligible receipts even if it
-- was active for a while. Accepted: archived is terminal, such a rule never discounted anything,
-- and the audit trail exists since 0005 for every rule changed through the API.
--
-- 0011 is not edited (migrations are checked by checksum); only the summing function changes,
-- with the same signature, so the wrappers rule_effectiveness and rule_effectiveness_live keep
-- calling it and stay inlined.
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
