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
  and not exists (select 1 from sale_line s where s.pricing_rule_id = r.id)
```

The `not exists` runs against 200,196 sale lines. It is served by the partial index `sale_line_rule_idx (pricing_rule_id) where pricing_rule_id is not null` from migration `0004`:

```
Nested Loop Anti Join (actual time=0.018..0.019 rows=0 loops=1)
  ->  Seq Scan on pricing_rule r  Filter: ((id = 3) AND (status = 'draft'))
  ->  Index Only Scan using sale_line_rule_idx on sale_line s  Index Cond: (pricing_rule_id = 3)
        Heap Fetches: 0
Execution Time: 0.076 ms
```

It is an index-only anti-join, so no sale line is read from the heap. Without that index, the guard would scan the 200,000-line table on every delete.
