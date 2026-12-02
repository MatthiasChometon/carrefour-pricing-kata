# SQL optimisation

How the queries of the back were checked with `EXPLAIN (ANALYZE, BUFFERS)` and why each index exists, or does not. Measurements come from the local PostgreSQL 17 container (`127.0.0.1:5440`, database `oneprice` after `pnpm db:seed`). Plans are shown with `costs off` and trimmed to the lines that matter.

## Pricing rules list (US1, L4)

### The query

`GET /pricing-rules` runs one statement (`back/pricing-rule/infrastructure/pg-pricing-rule-repository.ts`):

```sql
select <columns>, <windows as json_agg>, count(*) over () as total
from pricing_rule r
<where built only from the filters present>
order by r.priority desc, r.id
limit $n offset $m
```

- **`count(*) over ()`** returns the page and the total in one statement, hence one snapshot, so the total never disagrees with the page. The exception is a page past the end: it has no row to carry the count, so `countBeyondLastPage` runs a second statement, which may see rules committed in between. A total off by a concurrent write on an empty page is harmless.
- **The ordering ends with `id`**, so two rules with the same priority never swap between pages.
- **The `WHERE` clause holds only the filters given** (`list-filters.ts`). There is no `($1 is null or col = $1)` pattern, which would force one generic plan for every combination.
- **Windows are aggregated in a correlated subquery**, run only for the 20 rows of the page (`loops=20` below), not for every match.

### On the seeded database (30 rules, 22 time windows, 200,196 sale lines)

Default page:

```
Limit (actual time=0.172..0.181 rows=20 loops=1)
  ->  Sort  Sort Key: priority DESC, id  Sort Method: quicksort  Memory: 27kB
        ->  WindowAgg (rows=30)
              ->  Seq Scan on pricing_rule r (rows=30)  Buffers: shared hit=1
Execution Time: 0.606 ms
```

Filtered on `status = 'active'`, windows included:

```
Limit (actual time=0.618..1.007 rows=20 loops=1)  Buffers: shared hit=26
  ->  Seq Scan on pricing_rule r  Filter: (status = 'active')  Rows Removed by Filter: 6
  SubPlan 1
    ->  Aggregate (loops=20)
          ->  Seq Scan on pricing_rule_time_window w (loops=20)  Filter: (pricing_rule_id = r.id)
Execution Time: 1.166 ms
```

The whole table fits in **one 8 kB page**. A sequential scan is the right plan: no index can beat a one-page read.

### At 50,000 rules (synthetic load, rolled back)

To see when indexes start to matter, 50,000 rules were inserted inside a transaction, analysed, explained, then rolled back:

| Query (page of 20)                           | Plan                                                           | Buffers | Time    |
| -------------------------------------------- | -------------------------------------------------------------- | ------- | ------- |
| no filter                                    | Seq Scan → WindowAgg (50,030 rows) → top-N heapsort            | 770     | 30.6 ms |
| `status = active`                            | Bitmap Index Scan (`pricing_rule_active_*_idx`) → WindowAgg    | 786     | 15.6 ms |
| `activeAt` (period + windows)                | Bitmap Index Scan on active rows, hashed `NOT EXISTS`/`EXISTS` | 787     | 5.2 ms  |
| `productId`                                  | Seq Scan, 50,005 rows removed                                  | 773     | 4.9 ms  |
| `productId` + temporary `(product_id)` index | Bitmap Index Scan, 25 rows                                     | 30      | 0.48 ms |
| `segment = loyalty`                          | Seq Scan, 50,027 rows removed                                  | 770     | 5.4 ms  |
| no filter, **without** `count(*) over ()`    | Seq Scan → top-N heapsort                                      | 770     | 13.9 ms |

What this shows:

- **The total dominates the unfiltered page.** `count(*) over ()` must read every matching row, so no index on `(priority desc, id)` can make it stop after 20 rows. Without the total the query still sorts 50,000 rows (13.9 ms). Keyset pagination would be the fix for exports or infinite scroll. It is not worth it for a back-office list that shows page numbers.
- **An index on `product_id` for every status** would divide the product-filtered list by 10 at 50,000 rules. At the real volume (tens to a few hundred rules), the same query reads one or a few pages either way.
- **`status` and `activeAt` already use the partial indexes** of migration `0003` (`where status = 'active'`), which were created for the price engine.

### Decision: no new index migration

There is **no migration `0007`**. The rules table is a small, slowly changing reference table: 30 seeded rules, and a retailer's promotion catalogue stays in the hundreds. At that size every list query is a one-page scan under 2 ms. An extra index would cost a write on every create, patch and transition and save nothing measurable.

Indexes worth adding if the volume ever reaches tens of thousands of rules, in order:

1. `pricing_rule (product_id)` and `pricing_rule (category_id)` for all statuses (the current ones are partial, `active` only).
2. Keyset pagination on `(priority desc, id)` instead of `offset` with `count(*) over ()`.

### A fix found on the way: the weekday comparison

The first `activeAt` plan showed the window filter as:

```
Filter: (... ((iso_weekday)::numeric = '1'::numeric))
```

`extract(isodow from …)` returns `numeric`, so PostgreSQL cast the **column** `iso_weekday smallint` to `numeric`. That cast makes the second key of the primary key `(pricing_rule_id, iso_weekday, starts_at)` unusable. The filter now casts the **value** instead (`extract(...)::smallint`, commit `perf(back): compare the ISO weekday as smallint…`). With `enable_seqscan = off` the plan then becomes:

```
Index Only Scan using pricing_rule_time_window_pk on pricing_rule_time_window w
  Index Cond: ((pricing_rule_id = 5) AND (iso_weekday = (EXTRACT(isodow FROM ...))::smallint) AND (starts_at <= '14:00:00'))
```

With 22 windows the planner still picks a sequential scan, which is correct for one page. The fix keeps the full key usable when the table grows.

## Delete guard (ADR 0012)

`DELETE /pricing-rules/:id` deletes only an unused draft, and the check is part of the statement:

```sql
delete from pricing_rule r
where r.id = $1 and r.status = 'draft'
  and not exists (select 1 from sale_line_applied_rule a where a.pricing_rule_id = r.id)
```

Since migration `0008` ([ADR 0014](adr/0014-one-row-per-applied-rule.md)) the `not exists` reads `sale_line_applied_rule` (about 55,000 rows on the seed). It is served by `sale_line_applied_rule_rule_idx (pricing_rule_id, sale_line_id) include (discount_cents)`. On an unused draft (seed rule 28), the probe finds nothing in 6 buffers:

```
Delete on pricing_rule r (actual rows=0 loops=1)
  ->  Nested Loop Anti Join (actual rows=1 loops=1)
        ->  Seq Scan on pricing_rule r  Filter: ((id = 28) AND (status = 'draft'))
        ->  Index Scan using sale_line_applied_rule_rule_idx on sale_line_applied_rule a (actual rows=0 loops=1)
              Index Cond: (pricing_rule_id = 28)
              Buffers: shared hit=6
Execution Time: 5.106 ms   (of which the audit trigger and the two FK triggers)
```

A draft that was applied 10,447 times (rule 7 set back to draft inside a rolled-back transaction) is refused in 1.5 ms: the planner picks a bitmap scan of the 98 index pages for that rule, cheap enough not to force an index-only plan. Without the index, the guard would scan the whole table on every delete.

## Quote candidates (L5)

### The query

`POST /quotes` reads everything it needs in **one statement**, whatever the basket size (`back/quote/infrastructure/candidate-query.sql.ts`):

```sql
select s.segment_known, c.*
from (select exists (select 1 from customer_segment where code = $2) as segment_known) s
left join lateral (
  select p.id as product_id, p.label, p.base_price_cents, r.id as rule_id, ...
  from unnest($1::bigint[]) with ordinality as requested (id, position)
  join product p on p.id = requested.id
  left join pricing_rule r
    on (r.product_id = p.id or r.category_id = p.category_id)
    and (r.segment_code is null or r.segment_code = $2)
    and <ruleInForceAt('r', $3)>
) c on true
order by c.position, c.rule_id
```

- **One round-trip:** the product ids travel as one array (`unnest ... with ordinality` keeps the request order), and the segment check rides the same statement. An unknown segment still answers one row, with `segment_known = false`.
- **Unknown products** are simply missing from the result; the use case lists them in the `422`.
- **The in-force predicate is shared** with `GET /pricing-rules?activeAt` (`shared/infrastructure/database/rule-in-force-at.ts`): status `active`, `valid_from <= at < valid_until`, and a Europe/Paris time window if the rule has any. The quote and the list cannot disagree on which rules are in force.

### On the seeded database (2,160 products, 30 rules, 22 time windows)

A 20-line basket (the 14 products that carry a product rule plus 6 others), segment `loyalty`, Friday 2026-11-13 at 17:30 Paris time, plan trimmed:

```
Sort (actual time=0.558..0.567 rows=20 loops=1)  Buffers: shared hit=31
  InitPlan 1
    ->  Seq Scan on customer_segment  Filter: (code = 'loyalty')
  ->  Nested Loop Left Join (rows=20)
        Join Filter: ((r.product_id = p.id) OR (r.category_id = p.category_id))
        ->  Hash Join  Hash Cond: (p.id = requested.id)
              ->  Seq Scan on product p (rows=2160)  Buffers: shared hit=27
              ->  Function Scan on unnest requested (rows=20)
        ->  Materialize (rows=11 loops=20)
              ->  Seq Scan on pricing_rule r (rows=11)  Rows Removed by Filter: 19  Buffers: shared hit=3
                    SubPlan 3 -> Seq Scan on pricing_rule_time_window w (rows=22)
                    SubPlan 5 -> Seq Scan on pricing_rule_time_window w_1 (rows=2)
Planning Time: 3.445 ms
Execution Time: 0.785 ms
```

**31 buffers, under 1 ms.** The planner filters the 30 rules once (11 in force for `loyalty` at that instant), materialises them and joins them to the 20 products in memory. It reads the 27 pages of `product` rather than probing its primary key 20 times; both are tiny.

With `enable_seqscan`, `enable_hashjoin` and `enable_material` off, the plan the indexes allow is **slower at this size**: 184 buffers and 5.5 ms, through `product_pkey` (20 probes) and a `BitmapOr` of `pricing_rule_active_product_idx` and `pricing_rule_active_category_idx` per line. The planner is right to prefer the scans.

### At 50,000 rules (synthetic load, rolled back)

50,000 rules (a third active, three quarters on a product, a quarter on a category, periods spread over 2026) were inserted inside a transaction, analysed, then rolled back. The same basket:

```
Nested Loop Left Join (rows=42)  Buffers: shared hit=1052
  ->  Hash Join (p.id = requested.id)  (rows=20)
  ->  Bitmap Heap Scan on pricing_rule r (rows=2 loops=20)
        Recheck Cond: ((product_id = p.id AND status = 'active') OR (category_id = p.category_id AND status = 'active'))
        Rows Removed by Filter: 214
        ->  BitmapOr (loops=20)
              ->  Bitmap Index Scan on pricing_rule_active_product_idx (rows=6 loops=20)
              ->  Bitmap Index Scan on pricing_rule_active_category_idx (rows=209 loops=20)
Execution Time: 2.815 ms
```

Without any change, the planner switches to the **partial indexes of migration `0003`** (`where status = 'active'`), one `BitmapOr` per line, and the query stays under 3 ms. The rows removed are rules of the category that are not in force at that instant: they cost heap reads, not index work.

### Planning costs more than execution

On the seeded database the planner takes **~2.6 to 3.4 ms** to plan the statement and **~0.8 to 0.9 ms** to run it: planning dominates. A named prepared statement (`pg` with a `name` field) would let Postgres keep a plan per connection and skip most of that work.

It is **not used yet**, on purpose:

- The whole query stays around 4 ms, far under the 100 ms budget of the e2e test; the saving is real but not needed.
- After five runs Postgres may switch a prepared statement to a **generic plan**, built without the values of the product ids, the segment and the instant. On this query the best plan changes with the data (scans on the seed, a `BitmapOr` per line at 50,000 rules); a generic plan could pick the wrong one, and checking that needs the k6 load tests of L10.
- A named statement is cached per pooled connection, which adds one more thing to watch when the pool or the query changes.

If the k6 runs show planning as the bottleneck, the change is one `name` on the query, measured against `plan_cache_mode`.

### Decision: no new index migration

L5 added **no index migration** (migration `0008` came later, with L6, for `sale_line_applied_rule`). The existing partial indexes on `product_id` and `category_id` already serve the `OR` of the target, and only active rules can be candidates. An index on the validity period (`valid_from`, `valid_until`) would only pay off with thousands of active rules on the same category at different periods; it would cost a write on every rule change for no gain at the real volume.

The HTTP budget is checked end to end: after two warm-up calls, the median of 10 `POST /quotes` of 20 lines must stay under 100 ms (`quote.e2e.test.ts › time budget`).

## Rule effectiveness reports (US2, L6)

The SQL objects live in migration `0009_rule_effectiveness_reports.sql`; the reader is `back/report/infrastructure/pg-rule-report-reader.ts`. Measured on the seeded database: **60,000 sales, 300,170 sale lines, 54,979 applied rules, 33 rules**, June to November 2026. `EXPLAIN ANALYZE` adds its own timing overhead on this Docker for Windows host, so the wall-clock time of the plain query (`\timing`, warm cache) is given next to it.

| Report                                            | SQL                                        | Buffers                 | `EXPLAIN ANALYZE` | Plain query |
| ------------------------------------------------- | ------------------------------------------ | ----------------------- | ----------------- | ----------- |
| Effectiveness, 7 days, page of 20                 | `rule_effectiveness($from, $to, $segment)` | 210 hit                 | 53 ms             | ~32 ms      |
| Effectiveness, 30 days (default), page of 20      | same                                       | 784 hit                 | 239 ms            | 126–136 ms  |
| Effectiveness, 6 months                           | same                                       | 3,994 hit + 13,939 temp | 1,268 ms          | 760–780 ms  |
| All time                                          | view `pricing_rule_effectiveness_v`        | 3,335 hit + temp        | 780 ms            | 610–680 ms  |
| Daily trend of one rule, 30 days                  | `rule_daily_stats_mv` + `generate_series`  | 20                      | 0.6 ms            |             |
| Uplift, category rule (180 products), 2 × 30 days | `rule_uplift(...)`                         | 21,330 hit              | 45 ms             | 28 ms       |
| Uplift, product rule, 2 × 30 days                 | same                                       | 305 hit                 | 12 ms             |             |
| Refresh of the materialized view                  | `refresh_rule_daily_stats()`               | whole join              |                   | 171–182 ms  |

### Effectiveness over a period: a function, not a view

A view cannot take parameters, and a `where sold_at …` written on top of a view of per-rule totals would come too late: the totals are already summed over all time. The period and the segment must filter the **receipts before** the aggregation, and the usage rate needs the count of receipts inside each rule's validity. So the per-period figures are a `language sql stable` function, `rule_effectiveness(period_from, period_to, segment)`, and the view `pricing_rule_effectiveness_v` is that function called on `(-infinity, infinity)`: one definition for both.

Because the body is a single `select`, PostgreSQL **inlines** it into the caller: the plan below is the plan of the HTTP query itself, with the period as constants.

### Cost follows the period

The first version read the lines of the period through one hash join on a **sequential scan of
the whole `sale_line`** (2,502 pages) and hashed every applied rule: whatever the period, the
report paid for the whole history. The current body bounds both reads by id: receipts, lines and
applied rules are inserted in `sold_at` order, so the lines of a period lie between the smallest
and the largest receipt id of that period, and their applied rules between the smallest and the
largest line id. The planner then walks `sale_line_sale_idx` and the applied-rule primary key on
those ranges only. The id range is a narrowing, not the filter: the join on the period receipts
still decides, so a line inserted out of order is never miscounted, only read for nothing.

Same seeded database, warm cache, `EXPLAIN (ANALYZE, BUFFERS)` and plain query (`\timing`):

| Period            | Before: buffers        | Before: plain query | After: buffers          | After: plain query | Plan after                        |
| ----------------- | ---------------------- | ------------------- | ----------------------- | ------------------ | --------------------------------- |
| 7 days            | 2,881 hit              | 56–72 ms            | **210 hit**             | **~32 ms**         | index range scans only            |
| 30 days (default) | 2,960 hit              | 118–146 ms          | **784 hit**             | 126–136 ms         | index range scans only            |
| 6 months          | 3,334 hit + 5,518 temp | 545–680 ms          | 3,994 hit + 13,939 temp | 760–780 ms         | hashes spill with `work_mem` 4 MB |

30 days after the change (trimmed):

```
Limit  Buffers: shared hit=784
  CTE period_sale
    ->  Index Scan using sale_sold_at_idx on sale (rows=9647)  Buffers: shared hit=106
  CTE period_line
    ->  Hash Join (rows=48500)  Buffers: shared hit=583
          ->  Index Scan using sale_line_sale_idx on sale_line line (rows=48500)  Buffers: shared hit=580
                Index Cond: ((sale_id >= (InitPlan 2).col1) AND (sale_id <= (InitPlan 3).col1))   -- min/max of period_sale.id
  CTE rule_line
    ->  Hash Join (rows=16844)  Buffers: shared hit=758
          ->  Index Scan using sale_line_applied_rule_rank_uq on sale_line_applied_rule applied (rows=16844)
                Index Cond: ((sale_line_id >= (InitPlan 5).col1) AND (sale_line_id <= (InitPlan 6).col1))   -- min/max of period_line.id
  ->  Seq Scan on pricing_rule rule (rows=21)  Filter: ((status <> 'draft') AND validity overlaps the period)
  ->  Memoize  (eligible receipts per validity, segment and time windows)
```

A week now costs a fourteenth of the buffers, the month a quarter, and the time grows with the
period. Six months is slower than before: the period holds most of the history, the range scans
read nearly every page anyway, and the larger hashes spill to disk with the default `work_mem` of
4 MB. The HTTP layer caps a period at 366 days.

**From which volume the materialized view becomes the source.** Beyond about two to three months
of this seed (100,000+ period lines), a live report passes the 200 ms of an immediate answer. The
store doubles that volume in a month at twice the traffic, so that is the point to read long
periods from a daily aggregate: `rule_daily_stats_mv` would need the per-(day, rule) receipt
counts and basket sums (the usage rate needs eligible receipts per day and per rule validity,
segment and windows), and it only serves day-aligned Paris periods. Until then the live
function keeps arbitrary instants and exact figures; raising `work_mem` for the report role is
the cheaper first step if long periods become frequent. No index was added for this change: the
existing `sale_line_sale_idx` and applied-rule primary key serve the ranges, and none measured
useful beyond them.

What the plans show:

- **The period is found by index** (`sale_sold_at_idx`, 106 buffers for 9,647 receipts of a month).
- **The CTEs are `materialized`** on purpose: `period_line` is read twice (per-rule lines and per-receipt totals), and so is `rule_line` (line stats and distinct sales).
- **The eligible-receipt count is memoised** per validity, segment and time windows; a rule with time windows matches each receipt's Paris weekday and wall-clock time (`starts_at` inclusive, `ends_at` exclusive, as `ruleInForceAt`).
- **Drafts are filtered on `pricing_rule`** (`status <> 'draft'`): a draft never applied to a sale, so it would only add zeros and push real rules out of the flop.
- **Top and flop come from one aggregate**: the reader ranks the same per-rule figures twice with `row_number()` (descending and ascending, nulls last, ties by id), so both lists are measured once and always agree.
- **Sorting and paging cost nothing**: about 20 rows. The sort column is spliced from a whitelist (`effectiveness-sort-columns.constants.ts`), never from the request.

A first version computed the receipt totals with a lateral subquery per sale: **57,175 buffers and 268 ms** on the same month. Materialising the period lines once and grouping them (`sale_total`) divided the buffers by 19.

### Index before / after: the covering index was not kept

The obvious candidate is a covering index that lets the period lines come from the index alone:

```sql
create index sale_line_sale_cover_idx on sale_line (sale_id) include (id, quantity, line_total_cents);
```

It was created, measured after `vacuum analyze` (before the id-range bound above, against the sequential-scan plan) (so that the visibility map allows index-only scans), then dropped:

| Period            | Without                                                     | With the covering index                                                 |
| ----------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| 7 days            | Seq Scan on `sale_line`, 2,882 buffers, 100 ms              | Index Only Scan (2,243 loops, 0 heap fetches), 7,148 buffers, **57 ms** |
| 30 days (default) | Seq Scan, 2,961 buffers, 198–257 ms, plain query 125–158 ms | **same plan**: the planner keeps the Seq Scan, plain query 127–139 ms   |

The index only helps short periods, which are already fast, and changes nothing for the default month or longer periods. It would duplicate `sale_line_sale_idx` (3.4 MB) with three more columns and add one more index write per sale line, on the hottest insert path of a store. **Not kept.** It is the first thing to add if analysts mostly read a few days, together with partitioning `sale` and `sale_line` by month, which would shrink the scan for every period.

No other index is needed: `sale_sold_at_idx` (migration `0004`) serves the period, `sale_line_applied_rule_rule_idx (pricing_rule_id, sale_line_id) include (discount_cents)` (migration `0008`) serves the per-rule reads below, and `rule_daily_stats_mv_rule_day_uq` serves the daily trend.

### Why a materialized view for the daily trend

The daily trend of one rule (rule 7, 10,447 applied lines), computed live from the base tables:

```
GroupAggregate  Buffers: shared hit=3078
  ->  Hash Join (rows=10447)
        ->  Hash Join
              ->  Seq Scan on sale_line line (rows=300170)  Buffers: shared hit=2502
              ->  Hash  ->  Index Only Scan using sale_line_applied_rule_rule_idx (rows=10447)  Buffers: shared hit=96
        ->  Hash  ->  Seq Scan on sale (rows=60000)  Buffers: shared hit=480
Execution Time: 100.127 ms        (all time)
Execution Time: 63.387 ms         (30 days, parallel plan, 2,835 buffers)
```

The same answer from `rule_daily_stats_mv`:

```
Sort (rows=30)  Buffers: shared hit=18 read=2
  ->  Hash Left Join  Hash Cond: (calendar.day::date = stats.sales_day)
        ->  Nested Loop
              ->  Index Scan using materialized_view_refresh_pkey on materialized_view_refresh refresh
              ->  Function Scan on generate_series calendar (rows=30)
        ->  Hash  ->  Bitmap Heap Scan on rule_daily_stats_mv stats (rows=91)
                        ->  Bitmap Index Scan on rule_daily_stats_mv_rule_day_uq  Index Cond: (pricing_rule_id = 7)
Execution Time: 0.614 ms
```

**20 buffers and 0.6 ms instead of about 3,000 buffers and 60–100 ms.** The view holds 993 rows (one per rule and Paris day with sales, 184 kB). A trend is a chart an analyst redraws and compares between rules, and figures as old as the last refresh are fine for it (the response says how old with `refreshedAt`), so a periodic aggregate is the right trade.

The effectiveness report stays live: its period is free (any instant, not whole days) and its usage rate counts receipts of the period, which a daily per-rule aggregate cannot give back. The view keeps only `(day, rule)` pairs with sales; `generate_series` adds the empty days at read time, so the view does not grow with rules that sell nothing.

### Refresh cost

`refresh_rule_daily_stats()` runs `refresh materialized view concurrently` and records the instant in `materialized_view_refresh`: **171–182 ms** on the seed. The seed itself runs a plain `refresh materialized view` (nobody reads during a seed), then `analyze` so the planner knows the view's size. Concurrently means PostgreSQL builds the new content aside and applies the difference through the unique index `(pricing_rule_id, sales_day)`, so readers are never blocked (the integration test reads during an uncommitted refresh). The price is more work than a plain refresh, and the unique index it requires.

The cost grows with the whole history, not with the new day. `POST /reports/refresh` (pricing manager, 2 per minute) triggers it; in production it would be a nightly job. Past a few million lines, the next step is an incremental table fed day by day (recompute only yesterday) instead of a full refresh.

### Uplift

`rule_uplift` reads the lines of the targeted products through `sale_line_product_idx` and the two periods through a `BitmapOr` of `sale_sold_at_idx`. A product rule reads 305 buffers (12 ms). A category rule of 180 products reads 21,330 buffers (45 ms, 28 ms plain): 180 index probes and 21,249 lines, most of them outside both periods and dropped at the hash join on `sale`. The rate is computed there only, in `numeric` rounded to 4 decimals like `usage_rate`; the API passes it through. It is an on-demand report about one rule, well inside the budget; an index on `sale_line (product_id, sale_id)` would not help because the period lives on `sale`.

### Budget

The HTTP budget is checked end to end on the seeded test database: after two warm-up calls, the median of 10 `GET /reports/rules/effectiveness` must stay under **200 ms for a week** (measured ~45 ms) and **400 ms for November** (measured ~150 ms), the 400 ms past which a wait shows (`report.e2e.test.ts › /reports on the seeded database`). Both keep a real margin; `REPORT_BUDGET_MS` (the week budget, the month gets twice it) raises them on a slow runner.
