-- 60,000 receipts over 8 stores, opened 08:30-21:00 Paris time, 2026-06-01 -> 2026-11-30 as written,
-- translated to the week of the run by pg_temp.seed_day (see 0001_clear.sql).
-- June to August has no active promotion: it is the reference period of the uplift report.
select setseed(0.1201);
set local max_parallel_workers_per_gather = 0;

insert into sale (sold_at, segment_code, store_code)
select sold_at, segment_code, store_code
from (
  select
    date_trunc('second', (pg_temp.seed_day(date '2026-06-01') + floor(day_draw * 183)::int) + time '08:30'
      + time_draw * interval '12 hours 30 minutes') at time zone 'Europe/Paris' as sold_at,
    case
      when segment_draw < 0.55 then 'standard'
      when segment_draw < 0.90 then 'loyalty'
      else 'pass'
    end as segment_code,
    (array[
      'LYON-PART-DIEU', 'LYON-CONFLUENCE', 'VENISSIEUX', 'ECULLY',
      'GIVORS', 'VILLEURBANNE', 'BRON', 'MEYZIEU'
    ])[1 + floor(store_draw * 8)::int] as store_code,
    draw_number
  from (
    select draw_number, random() as day_draw, random() as time_draw, random() as segment_draw,
      random() as store_draw
    from generate_series(1, 60000) as draw_number
  ) as draws
) as receipts
order by sold_at, draw_number;
