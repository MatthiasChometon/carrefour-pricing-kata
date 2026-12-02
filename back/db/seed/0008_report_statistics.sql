-- Fills the daily report statistics (migration 0009) from the seeded sales, so that
-- GET /reports/rules/:id/daily answers right after a seed, without waiting for a refresh. Nobody
-- reads the view during a seed, so a plain refresh (no concurrently) does the job faster.
refresh materialized view rule_daily_stats_mv;

insert into materialized_view_refresh (view_name, refreshed_at)
values ('rule_daily_stats_mv', now())
on conflict (view_name) do update set refreshed_at = excluded.refreshed_at;

-- 0006_analyze ran before the view was filled: its statistics come now.
analyze rule_daily_stats_mv;
