-- Makes the seed rerunnable and its identifiers deterministic; reference segments are kept.
truncate sale_line_applied_rule, sale_line, sale, pricing_rule_time_window, pricing_rule, product, category, audit_log
restart identity;

-- Seed calendar. Every date in these files is written as if the seed ran on Tuesday 2026-12-01
-- (sales up to the day before, rules running on). The seed translates them by whole weeks to the
-- latest Tuesday 2026-12-01 + 7k that is not after the day it runs (Europe/Paris), so the data
-- always ends within the last week and the active rules are in force now. Whole weeks keep every
-- weekday and therefore every time-window discount: the data is identical, only translated.
-- `PGOPTIONS='-c oneprice.seed_today=YYYY-MM-DD'` pins the day of the run, never in the future: the
-- daily view would be refreshed before every sale, so every report would be computed live.
-- The calendar lives in temporary objects of the seeding connection (all files share it).
do $$
begin
  if nullif(current_setting('oneprice.seed_today', true), '')::date
    > (now() at time zone 'Europe/Paris')::date then
    raise exception 'oneprice.seed_today (%) is after today in Europe/Paris',
      current_setting('oneprice.seed_today', true);
  end if;
end
$$;

drop table if exists pg_temp.seed_calendar;
create temp table seed_calendar as
select 7 * floor((
  coalesce(
    nullif(current_setting('oneprice.seed_today', true), '')::date,
    (now() at time zone 'Europe/Paris')::date
  ) - date '2026-12-01'
) / 7.0)::int as shift_days;

-- A written Paris date, translated.
create or replace function pg_temp.seed_day(written date) returns date
language sql stable
as $$ select written + shift_days from pg_temp.seed_calendar $$;

-- A written Paris wall-clock time, translated, as an instant.
create or replace function pg_temp.seed_at(written timestamp) returns timestamptz
language sql stable
as $$ select (written + shift_days * interval '1 day') at time zone 'Europe/Paris' from pg_temp.seed_calendar $$;
