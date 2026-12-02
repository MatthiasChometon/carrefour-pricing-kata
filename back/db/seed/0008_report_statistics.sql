-- Fills the daily report statistics (migration 0009) from the seeded sales, so that
-- GET /reports/rules/:id/daily answers right after a seed, without waiting for a refresh.
select refresh_rule_daily_stats();
