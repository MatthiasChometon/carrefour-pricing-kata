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

The seed as it was on the day of this measurement; it has grown since ([current figures](data-model.md#seed)), which leaves a one-page scan of a table of a few dozen rules unchanged.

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
- **The other sorts of the list** (`name`, `validFrom`, `updatedAt`, picked by the back-office column headers) have no index on purpose: the window count already reads every matching row, so the sort runs on rows in memory either way, and four more indexes would slow every rule write for no read gain.
- **An index on `product_id` for every status** would divide the product-filtered list by 10 at 50,000 rules. At the real volume (tens to a few hundred rules), the same query reads one or a few pages either way.
- **`status` and `activeAt` already use the partial indexes** of migration `0003` (`where status = 'active'`), which were created for the price engine.

### Decision: no new index migration

**No index migration was added for the list.** The rules table is a small, slowly changing reference table: a few dozen seeded rules, and a retailer's rule catalogue stays in the hundreds. At that size every list query is a one-page scan under 2 ms. An extra index would cost a write on every create, patch and transition and save nothing measurable.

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

`POST /quotes` reads everything it needs in **one statement**, whatever the basket size (`back/quote/infrastructure/query/candidate-query.sql.ts`). It reads only the views that `catalog` and `pricing-rule` publish ([ADR 0023](adr/0023-published-read-models.md)); PostgreSQL inlines them, so the plans below are the ones of the tables:

```sql
select s.segment_known, c.*
from (select exists (select 1 from catalog_customer_segment where code = $2) as segment_known) s
left join lateral (
  select p.id as product_id, p.label, p.base_price_cents, o.id as rule_id, ...
  from unnest($1::bigint[]) with ordinality as requested (id, position)
  join catalog_product p on p.id = requested.id
  left join pricing_rule_offer o
    on (o.product_id = p.id or o.category_id = p.category_id)
    and (o.segment_code is null or o.segment_code = $2)
    and <offerInForceAt('o', $3)>
) c on true
order by c.position, c.rule_id
```

- **One round-trip:** the product ids travel as one array (`unnest ... with ordinality` keeps the request order), and the segment check rides the same statement. An unknown segment still answers one row, with `segment_known = false`.
- **Unknown products** are simply missing from the result; the use case lists them in the `422`.
- **The in-force predicate is shared** with `GET /pricing-rules?activeAt` (`back/pricing-rule/infrastructure/rule-in-force-at.ts`: `offerInForceAt` over the published views for the quote, `ruleInForceAt` over the tables for the list, one body): status `active`, `valid_from <= at < valid_until`, and a Europe/Paris time window if the rule has any. The quote and the list cannot disagree on which rules are in force.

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

## Rule shadowing and history (ADR 0028)

Measured on the e2e database (`oneprice_e2e_prh`: 33 rules, 27 active, 2,160 products, 55 audit rows), then with about 50,000 synthetic rules (40,932 active) inserted in a transaction, analysed and rolled back, as above.

### The shadowing scene

`SHADOWING_SCENE_QUERY` reads the rule and the active rules that can meet it, with the cheapest base price each targets. A `subject` CTE reads the rule by `pricing_rule_pkey` and computes once its category, the ids of that category's products and their cheapest price. The rivals come in a second branch, `union all` the subject row:

```sql
select r.* from pricing_rule r cross join subject
where r.status = 'active' and r.id <> $1 and (r.valid_until is null or r.valid_until > $2)
  and (r.category_id = subject.category_id or r.product_id = any(subject.product_ids))
```

A first version joined the subject and its rivals with `on r.id = subject.id or (r.status = 'active' and ...)`: that `OR` cannot use a partial index, so even with `enable_seqscan = off` the plan was an `Index Scan using pricing_rule_pkey` over the whole table, with the `OR` as a filter. Split in two branches, each one is served by an index. On the e2e database the planner rightly reads the 33-row table sequentially; with `enable_seqscan = off`, the rivals of a product rule:

```
->  Bitmap Heap Scan on pricing_rule r_2 (rows=1 loops=1)  Buffers: shared hit=3
      Recheck Cond: ((category_id = subject_1.category_id AND status = 'active') OR (product_id = ANY (subject_1.product_ids) AND status = 'active'))
      Rows Removed by Filter: 2
      ->  BitmapOr
            ->  Bitmap Index Scan on pricing_rule_active_category_idx (rows=2)
            ->  Bitmap Index Scan on pricing_rule_active_product_idx (rows=1)
SubPlan 4  ->  Index Scan using pricing_rule_time_window_pk on pricing_rule_time_window w (loops=2)
Execution Time: 0.762 ms
```

At 50,000 rules the default planner picks the same `BitmapOr` on its own:

```
Sort (rows=2398)
  ->  Bitmap Heap Scan on pricing_rule r_2 (rows=2397 loops=1)
        Rows Removed by Filter: 1011
        ->  BitmapOr
              ->  Bitmap Index Scan on pricing_rule_active_category_idx (rows=1769)
              ->  Bitmap Index Scan on pricing_rule_active_product_idx (rows=1639)
  SubPlan 4  ->  Aggregate (loops=2398)  ->  Seq Scan on pricing_rule_time_window w (rows=0 loops=2398)
Execution Time: 21.062 ms     (product rule; 18.140 ms for a category rule)
```

The rows removed are the rule itself and rivals whose validity has ended. The time windows are read once per row, by a sequential scan of the 22-row window table (the synthetic rules have no windows); on the small database, with `enable_seqscan = off`, it is `pricing_rule_time_window_pk`. An earlier version computed the cheapest price of the category in the select list, once per rival: about 67 ms of a 99 ms run at this volume; computed once in the CTE, the query runs in about 18–26 ms. 2,400 rivals of one rule is far beyond the real volume (27 active rules in all); no index was added.

### The history

`RULE_HISTORY_QUERY` checks that the rule exists (`pricing_rule_pkey`), counts its audit rows and reads one page of them, newest first, all through `audit_log_row_idx` (`table_name`, `row_id`). Rule 13, 8 entries, at 50,000 rules and 50,050 audit rows:

```
InitPlan 1  ->  Index Only Scan using pricing_rule_pkey on pricing_rule r (rows=1)
InitPlan 2  ->  Aggregate  ->  Index Only Scan using audit_log_row_idx on audit_log a (rows=8)
InitPlan 3  ->  Aggregate  ->  Limit (rows=8)  ->  Sort  ->  Index Scan using audit_log_row_idx on audit_log a_1 (rows=8)
Planning Time: 0.629 ms
Execution Time: 0.336 ms
```

On the e2e database the two `audit_log` reads are a `Bitmap Index Scan on audit_log_row_idx` instead, 0.42 ms. The sort is on the rows of one rule only (8 here), so no index on `occurred_at` was added.

## Rule effectiveness reports (US2, L6)

The SQL objects live in migrations `0009_rule_effectiveness_reports.sql` (first, live version) and `0011_rule_effectiveness_hybrid.sql` (the hybrid read below), redefined by `0014` and by `0016_rule_attributed_revenue.sql` (the attributed revenue, [below](#attributed-revenue-migration-0016)); the reader is `back/report/infrastructure/reading/pg-rule-report-reader.ts`. Measured on the seeded database: **60,000 sales, 300,170 sale lines, 54,986 applied rules, 33 rules**, June to November 2026. Every effectiveness figure is the page query of the reader (`rule-stats.sql.ts`, a page of 20 with its total), prepared like `pg` does it, warm cache. `EXPLAIN ANALYZE` adds its own overhead on this Docker for Windows host, so the wall-clock time of the plain execution (`\timing`) is given next to it.

| Report                                            | SQL                                        | Buffers    | Planning + execution | Plain query |
| ------------------------------------------------- | ------------------------------------------ | ---------- | -------------------- | ----------- |
| Effectiveness, 7 days, Paris midnights            | `rule_effectiveness($from, $to, $segment)` | 60 hit     | 19.6 + 3.0 ms        | 7–10 ms     |
| Effectiveness, 30 days (default), Paris midnights | same                                       | 62 hit     | 19.4 + 2.8 ms        | 8–11 ms     |
| Effectiveness, 6 months, Paris midnights          | same                                       | 64 hit     | 18.9 + 3.8 ms        | 9–11 ms     |
| Effectiveness, 30 days, both ends mid-day         | same                                       | 1,185 hit  | 23.5 + 24.7 ms       | 14–16 ms    |
| Effectiveness, 6 months, both ends mid-day        | same                                       | 1,272 hit  | 21.6 + 18.2 ms       | 16–21 ms    |
| All time                                          | view `pricing_rule_effectiveness_v`        | view only  |                      | 7–9 ms      |
| Daily trend of one rule, 30 days                  | `rule_daily_stats_mv` + `generate_series`  | ~20        | < 1 ms               |             |
| Uplift, category rule (180 products), 2 × 30 days | `rule_uplift(...)`                         | 21,330 hit | 45 ms                | 28 ms       |
| Uplift, product rule, 2 × 30 days                 | same                                       | 305 hit    | 12 ms                |             |
| Refresh of the materialized view                  | `refresh_rule_daily_stats()`               | whole join |                      | 1.0–1.1 s   |

### Effectiveness over a period: a function, not a view

A view cannot take parameters, and a `where sold_at …` written on top of a view of per-rule totals would come too late: the totals are already summed over all time. The period and the segment must filter the **receipts before** the aggregation, and the usage rate needs the count of receipts inside the time each rule was really in force. So the per-period figures are `language sql stable` functions, `rule_effectiveness(period_from, period_to, segment)`, and the view `pricing_rule_effectiveness_v` is that function called on `(-infinity, infinity)`: one definition for both.

Every function in the chain is a single `select` with no `set` clause and no subquery among its arguments, so PostgreSQL **inlines** all of them into the reader's query and plans it with the actual period. That matters: `rule_activity` first carried `set search_path = public` (a materialized view is refreshed with `search_path = pg_catalog, pg_temp`), which blocks inlining; planned blind to the period, the all-time refresh chose 60,000 index probes on `sale_line` and took 1.6 s, then 2.9 s. Its tables are schema-qualified instead.

### Hybrid: the view for whole Paris days, live for the rest

The first version read every line of the period live. Bounding the reads by id ranges (receipts, lines and applied rules inserted in `sold_at` order) cut a week to 210 buffers, but it relied on ids following `sold_at`, wrecked the planner's estimates and left six months at 760–900 ms. **It is gone.** The reports now read pre-summed days:

- `rule_daily_stats_mv` keeps one row per **(Paris day, rule, segment)** with `lines`, `units`, `revenue_cents`, `discount_cents`, `sales`, `basket_cents` and `eligible_sales`: 3,831 rows, 680 kB, all time. Every column is **additive**: a receipt has one sale instant, so one Paris day, and one segment, so summing days and segments counts each line, cent, receipt and eligible receipt once. The average basket and the usage rate are ratios: they are recomputed from the summed parts (`basket_cents / sales`, `sales / eligible_sales`), never averaged.
- `rule_activity(from, to, segment)` computes the same columns live over any instants. It is the definition of the view (`rule_activity('-infinity', 'infinity')`), so view and live parts cannot drift apart.
- `rule_effectiveness` sums the view over the whole Paris days `[ceil_day(from), min(floor_day(to), day of the last refresh))` and calls `rule_activity` live only for the partial day at each end and for the days since the last refresh, then ranks, pages, builds top and flop from the summed parts. `rule_effectiveness_live` is the same with the view switched off: the reference.

**The key proof is an integration test**, not a plan: `PgRuleReportReader › view for whole days, live for the rest` builds four receipts a day (standard and loyalty, inside and outside a time window) over November and both changes of time, with rules activated and archived mid-day, and checks `rule_effectiveness == rule_effectiveness_live` row for row over Paris-aligned periods, a loyalty-only month, periods cut mid-day, a period within one day, a period across an activation, the 23-hour 29 March and the 25-hour 25 October (whole days and mid-day ends), and a period whose tail holds a sale made after the last refresh. On the seed, `except` between both functions is empty over June 3, 13:17 to November 28, 09:12 and over a loyalty November.

Same seeded database, page of 20, plain query:

| Period            | Live, id-range narrowing (dropped) | Pure live (`rule_effectiveness_live`) | Hybrid, Paris midnights | Hybrid, ends mid-day |
| ----------------- | ---------------------------------- | ------------------------------------- | ----------------------- | -------------------- |
| 7 days            | ~32 ms                             | 45 ms                                 | **7–10 ms**             |                      |
| 30 days (default) | 126–136 ms                         | 148 ms                                | **8–11 ms**             | **14–16 ms**         |
| 6 months          | 760–900 ms                         | 850 ms                                | **9–11 ms**             | **16–21 ms**         |

The cost no longer follows the length of the period: an aligned month reads 62 buffers, six months 64. Each mid-day end adds one live Paris day (~200 receipts, ~1,000 lines): ~1,100 buffers through `sale_sold_at_idx` and `sale_line_sale_idx`. Planning the inlined query (~20 ms under `EXPLAIN`, less in the plain timing) is now the largest part; a named prepared statement would keep that plan per connection if it ever mattered.

30 days, Paris midnights (trimmed):

```
Limit  Buffers: shared hit=62
  ->  WindowAgg  ->  Sort
        ->  Hash Right Join (pricing_rule)
              ->  HashAggregate (per rule)
                    ->  Append
                          ->  Bitmap Heap Scan on rule_daily_stats_mv stats (rows=1134)  Buffers: shared hit=56
                                ->  Bitmap Index Scan on rule_daily_stats_mv_day_idx  Index Cond: (sales_day >= first_day AND sales_day < end_day)
                          ->  rule_activity, live edges: Index Scan using sale_sold_at_idx on sale (never executed)
                          ->  ... sale_line_sale_idx, sale_line_applied_rule (never executed)
Execution Time: 2.841 ms
```

30 days, both ends mid-day: the same view scan (1,095 rows), plus the two live edges: `Index Scan using sale_sold_at_idx on sale (rows=94 loops=2)`, `Index Scan using sale_line_sale_idx` (762 buffers) and one sequential read of `sale_line_applied_rule` (351 pages, cheaper than ~1,000 probes of its primary key `sale_line_applied_rule_pk`). Execution 24.7 ms with `EXPLAIN`, 14–16 ms plain.

**Freshness.** The view holds the sales recorded before its last refresh, and the days from the Paris day of that refresh on are read live, so a sale made at checkout time is in the next report without a refresh (the test above). A **back-dated** import into a day before the last refresh is not: it must be followed by `POST /reports/refresh` (the integration tests refresh after inserting past sales for that reason).

**Watermark margin (migration `0012`).** `0011` let the view answer every Paris day before the day of `refreshed_at`. A checkout stamped `sold_at` 23:59:58 that commits after a refresh snapshot taken at 00:00:03 belongs to the previous day but is not in the view, and no live part read that day: the report missed it until the next refresh. The view now stops at the Paris day of `refreshed_at - 15 minutes` (no checkout transaction lasts that long), and later days are read live. A refresh in the first quarter-hour after midnight leaves one more day live, about 15 ms. Tested by `… › counts a sale committed after the refresh on the day before it`.

What else the plans show:

- **Eligibility follows when a rule was really in force** (migration `0010`): a receipt counts for a rule when it falls in `[max(valid_from, activated_at), min(valid_until, archived_at))`, in its segment and, for a rule with time windows, inside one of them in Paris wall-clock time (a copy of `ruleInForceAt`, guarded by tests named in `rule-in-force-at.ts`). A rule never in force in the period is left out; a draft or a rule archived from draft never is.
- **Eligibility is counted per day, not per receipt, where it can be.** A rule without time windows that is in force for a whole Paris day takes that day's receipt count at once; only the day it starts or stops is checked receipt by receipt, and rules with time windows go through a semi-join on `(pricing_rule_id, iso_weekday)`. Checking every receipt against every rule (1.7 million pairs on the seed) made the refresh 2.9 s; this brings it to 1.0 s.
- **The CTEs are `materialized`** on purpose: the period lines are read twice (per-rule lines and per-receipt totals), and so are the applied rules (line stats and distinct sales).
- **Top and flop come from one aggregate**: the reader ranks the same per-rule figures twice with `row_number()` (descending and ascending, nulls last, ties by id), so both lists are measured once and always agree.
- **Sorting and paging cost nothing**: about 30 rows. The sort column is spliced from a whitelist (`effectiveness-sort-columns.constants.ts`), never from the request.

### Attributed revenue (migration `0016`)

`rule_activity` also splits each discounted line's total between its rules, pro rata of their discounts, exactly in cents ([ADR 0027](adr/0027-attributed-revenue-and-uplift-limits.md)): integer division for the floors, then `row_number()` over the line, by remainder descending and rule id, hands out the cents left (`line_total - sum(floor)` over the line, fewer than its rules). The applied rows of the period are read once, as before; the new step is one sort of them by line and two window aggregates:

```
Subquery Scan on rule_line                         (54,986 rows, all time)
  ->  WindowAgg                                    row_number() over the line
        ->  WindowAgg                              sum(floor_cents) over the line
              ->  Sort  Sort Key: sale_line_id, remainder DESC, pricing_rule_id
                    ->  Hash Join (period_line, applied rules)
```

About 100 ms of the all-time refresh under `EXPLAIN ANALYZE`, lost in its noise outside it. Same seeded database, same host, warm cache, measured on `main` before the migration and after it:

| Measure                                                       | Before `0016`                     | After `0016`                          |
| ------------------------------------------------------------- | --------------------------------- | ------------------------------------- |
| `refresh_rule_daily_stats()` (concurrently), six runs         | 1.06–1.57 s                       | 1.13–1.28 s                           |
| Plain `refresh materialized view`                             | 1.15–1.40 s                       | 1.11–1.17 s                           |
| Page of 20, 30 days, Paris midnights (plain / `EXPLAIN` exec) | 7–13 ms / 2.6 ms, 59 buffers      | 6.5–12 ms / 1.8–2.0 ms, 62 buffers    |
| Page of 20, 27 days, both ends mid-day                        | 18–19 ms / 25.8 ms, 1,619 buffers | 18.6–22.5 ms / 25.7 ms, 1,622 buffers |
| All time, `pricing_rule_effectiveness_v`                      | 8–11 ms                           | 8–15 ms                               |
| `rule_daily_stats_mv`                                         | 3,831 rows, 744 kB                | 3,831 rows, 744 kB                    |

Both columns were measured in one session on 3 December 2026, on the same seeded database; the figures of the first table of this section come from earlier runs, when `0011` was written, so compare the two columns with each other rather than with it. No measurable regression: the spread between runs on this Docker for Windows host is wider than the difference. The plans of the pages are those above, one window step more in the live edges. On the seed, the attributed revenues of all rules add up to 660,011.56 €, the total of the discounted lines, where the raw revenues add up to 671,424.94 € (1,165 lines carry more than one rule); `except` between `rule_effectiveness` and `rule_effectiveness_live` is still empty over June 3, 13:17 to November 28, 09:12, the new column included.

### Index before / after: the covering index was not kept

The obvious candidate for the live part is a covering index that lets the period lines come from the index alone:

```sql
create index sale_line_sale_cover_idx on sale_line (sale_id) include (id, quantity, line_total_cents);
```

It was created, measured after `vacuum analyze` (so that the visibility map allows index-only scans) against the first, fully live version, then dropped:

| Period            | Without                                                     | With the covering index                                                 |
| ----------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| 7 days            | Seq Scan on `sale_line`, 2,882 buffers, 100 ms              | Index Only Scan (2,243 loops, 0 heap fetches), 7,148 buffers, **57 ms** |
| 30 days (default) | Seq Scan, 2,961 buffers, 198–257 ms, plain query 125–158 ms | **same plan**: the planner keeps the Seq Scan, plain query 127–139 ms   |

With the hybrid, the live part is at most two partial days and the tail since the last refresh, which `sale_line_sale_idx` already serves in about a thousand buffers. The covering index would duplicate it (3.4 MB) with three more columns and add one more index write per sale line, on the hottest insert path of a store. **Not kept.**

The indexes the reports use: `sale_sold_at_idx` (migration `0004`) for the live periods, `sale_line_sale_idx` for their lines, `sale_line_applied_rule_rule_idx (pricing_rule_id, sale_line_id) include (discount_cents)` (migration `0008`) for the per-rule reads below, `rule_daily_stats_mv_day_idx (sales_day)` for the effectiveness over a period and `rule_daily_stats_mv_rule_day_segment_uq (pricing_rule_id, sales_day, segment_code)` for the daily trend (and `refresh ... concurrently`).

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

(Measured on the first view, one row per rule and day. Since migration `0011` the view keeps one row per segment as well, so the reader sums up to three rows per day, through `rule_daily_stats_mv_rule_day_segment_uq`; the plan keeps the same shape and size.)

**20 buffers and 0.6 ms instead of about 3,000 buffers and 60–100 ms.** The first view held 993 rows (one per rule and Paris day with sales, 184 kB); since `0011` it holds 3,831 rows at the grain (Paris day, rule, segment), with eligible receipts even on days without a discounted line (680 kB). A trend is a chart an analyst redraws and compares between rules, and figures as old as the last refresh are fine for it (the response says how old with `refreshedAt`), so a periodic aggregate is the right trade.

The effectiveness report reads the same view since `0011`: see the hybrid above. `generate_series` adds the empty days of the trend at read time, so the view does not grow with rules that sell nothing.

### Refresh cost

`refresh_rule_daily_stats()` runs `refresh materialized view concurrently` and records the instant in `materialized_view_refresh`: **1.0–1.1 s** on the seed (a plain refresh: 0.9–1.0 s). The seed itself runs a plain `refresh materialized view` (nobody reads during a seed), then `analyze` so the planner knows the view's size. Concurrently means PostgreSQL builds the new content aside and applies the difference through the unique index `rule_daily_stats_mv_rule_day_segment_uq`, so readers are never blocked (the integration test reads during an uncommitted refresh).

The first view (lines, units and cents per rule and day) refreshed in 171–182 ms. The hybrid's view also holds the receipts, the basket totals (every line of every receipt) and the eligible receipts per rule, day and segment: the refresh costs about five times more, once, so that every report over a period costs 10 to 80 times less. The cost grows with the whole history, not with the new day. `POST /reports/refresh` (pricing manager, 2 per minute) triggers it; in production it would be a nightly job. Past a few million lines, the next step is an incremental table fed day by day (recompute only the days that changed) instead of a full refresh.

### Uplift

`rule_uplift` reads the lines of the targeted products through `sale_line_product_idx` and the two periods through a `BitmapOr` of `sale_sold_at_idx`. A product rule reads 305 buffers (12 ms). A category rule of 180 products reads 21,330 buffers (45 ms, 28 ms plain): 180 index probes and 21,249 lines, most of them outside both periods and dropped at the hash join on `sale`. The rate is computed there only, in `numeric` rounded to 4 decimals like `usage_rate`; the API passes it through. It is an on-demand report about one rule, well inside the budget; an index on `sale_line (product_id, sale_id)` would not help because the period lives on `sale`.

### Budget

The HTTP budget is checked end to end on the seeded test database: after two warm-up calls, the median of 10 `GET /reports/rules/effectiveness` must stay under **200 ms for a week and for November** alike (`REPORT_BUDGET_MS`, `report.e2e.test.ts › /reports on the seeded database`), the time under which an answer feels immediate. The query itself takes about 10 ms of it; `REPORT_BUDGET_MS` raises the budget on a slow runner.
