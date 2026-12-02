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

There is **no migration `0008`**. The existing partial indexes on `product_id` and `category_id` already serve the `OR` of the target, and only active rules can be candidates. An index on the validity period (`valid_from`, `valid_until`) would only pay off with thousands of active rules on the same category at different periods; it would cost a write on every rule change for no gain at the real volume.

The HTTP budget is checked end to end: after two warm-up calls, the median of 10 `POST /quotes` of 20 lines must stay under 100 ms (`quote.e2e.test.ts › time budget`).
