# Data model

PostgreSQL 17, plain SQL migrations in [`back/db/migrations`](../back/db/migrations), a deterministic
seed in [`back/db/seed`](../back/db/seed). The database is the last line of defence: every business
invariant that can be expressed declaratively is a **named** constraint, so the API can map a
constraint name to a precise error message instead of guessing from a driver error.

```mermaid
erDiagram
  customer_segment ||--o{ pricing_rule : "targets (null = everyone)"
  customer_segment ||--o{ sale : "is the customer of"
  category ||--o{ product : groups
  category ||--o{ pricing_rule : "is targeted by"
  product ||--o{ pricing_rule : "is targeted by"
  pricing_rule ||--o{ pricing_rule_time_window : "is restricted to"
  pricing_rule ||--o{ sale_line_applied_rule : "is applied in"
  sale_line ||--o{ sale_line_applied_rule : "is discounted by"
  sale ||--|{ sale_line : contains
  product ||--o{ sale_line : "is sold in"

  customer_segment {
    text code PK "standard | loyalty | pass"
    text label
  }
  category {
    smallint id PK
    text code UK
    text label
  }
  product {
    bigint id PK
    char13 ean UK "valid EAN-13"
    text label
    smallint category_id FK
    integer base_price_cents "> 0"
    timestamptz created_at
  }
  pricing_rule {
    bigint id PK
    text name
    text description
    pricing_rule_kind kind "percentage | fixed_amount | buy_x_get_y"
    numeric percentage_off "(0, 100]"
    integer amount_off_cents "> 0"
    smallint buy_quantity ">= 1"
    smallint get_quantity ">= 1"
    bigint product_id FK "exactly one target"
    smallint category_id FK "exactly one target"
    text segment_code FK
    timestamptz valid_from
    timestamptz valid_until "exclusive, null = open-ended"
    smallint priority "0..1000"
    boolean stackable
    pricing_rule_status status "draft | active | archived"
    timestamptz activated_at "null = never in force"
    timestamptz archived_at
    integer version "optimistic locking"
    timestamptz created_at
    timestamptz updated_at "trigger"
  }
  pricing_rule_time_window {
    bigint pricing_rule_id PK, FK
    smallint iso_weekday PK "1 = Monday .. 7 = Sunday"
    time starts_at PK "Europe/Paris wall clock"
    time ends_at "> starts_at, 24:00 allowed"
  }
  sale {
    bigint id PK
    timestamptz sold_at
    text segment_code FK
    text store_code
  }
  sale_line {
    bigint id PK
    bigint sale_id FK
    bigint product_id FK
    integer quantity "> 0"
    integer unit_base_price_cents "> 0"
    integer discount_cents ">= 0, sum of the applied rules"
    integer line_total_cents "generated, >= 0"
  }
  sale_line_applied_rule {
    bigint sale_line_id PK, FK
    bigint pricing_rule_id PK, FK
    smallint rank UK "1 = applied first"
    integer discount_cents "> 0, what this rule took"
  }
  audit_log {
    bigint id PK
    text table_name
    bigint row_id
    text action "INSERT | UPDATE | DELETE"
    text actor "oneprice.actor setting"
    jsonb before
    jsonb after
    timestamptz occurred_at
  }
  app_user {
    bigint id PK
    text email UK "lower-case"
    text password_hash "scrypt$N$r$p$salt$key"
    app_user_role role "pricing_manager | data_analyst"
    timestamptz created_at
  }
```

`app_user` stands alone: API accounts are not linked to business rows.

## Report objects (US2, migrations `0009`–`0012`, `0014`, `0015`)

The reports read only these objects; their definitions are in
[`0009_rule_effectiveness_reports.sql`](../back/db/migrations/0009_rule_effectiveness_reports.sql),
[`0011_rule_effectiveness_hybrid.sql`](../back/db/migrations/0011_rule_effectiveness_hybrid.sql)
and [`0012_rule_effectiveness_watermark.sql`](../back/db/migrations/0012_rule_effectiveness_watermark.sql),
redefined by [`0014_report_published_view.sql`](../back/db/migrations/0014_report_published_view.sql)
to read the views `pricing-rule` and `catalog` publish instead of their tables
([ADR 0026](adr/0026-report-reads-published-views.md)), then by
[`0016_rule_attributed_revenue.sql`](../back/db/migrations/0016_rule_attributed_revenue.sql) to add the
attributed revenue ([ADR 0027](adr/0027-attributed-revenue-and-uplift-limits.md)), the measurements in [`sql-optimisation.md`](sql-optimisation.md#rule-effectiveness-reports-us2-l6).
Every figure comes from `sale_line_applied_rule` ([ADR 0014](adr/0014-one-row-per-applied-rule.md)),
so a stacked line credits each of its rules with what that rule took off. `report` owns that table
and publishes `report_rule_usage` ([`0015_report_rule_usage_view.sql`](../back/db/migrations/0015_report_rule_usage_view.sql)),
the rules that priced at least one sale line, which the delete guard of `pricing-rule` reads
([ADR 0012](adr/0012-delete-only-unused-drafts.md)).

| Object                                                                                 | Kind                                                   | What it gives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pricing_rule_reported`                                                                | view, published by `pricing-rule` (`0014`)             | Every rule, drafts included: `id`, `name`, `kind`, `status`, `segment_code`, `product_id`, `category_id`, `valid_from`, `valid_until`, `activated_at`, `archived_at`. The only way the reports, in SQL and in code, read a rule; its time windows come from `pricing_rule_offer_window`, its products from `catalog_product` (both `0013`).                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `rule_activity(p_from, p_to, p_segment)`                                               | `language sql stable` function, inlined by the planner | Live figures per **(Europe/Paris day, rule, segment)** over `[p_from, p_to)`: `lines`, `units`, `revenue_cents` (lines after every discount, a stacked line whole for each of its rules), `attributed_revenue_cents` (each line's total split between its rules pro rata of their discounts, exact in cents: floors, then the leftover cents to the largest remainders, ties to the lowest rule id), `discount_cents` (this rule only), `sales`, `basket_cents` (total of those receipts) and `eligible_sales` (receipts made while the rule was really in force: `[max(valid_from, activated_at), min(valid_until, archived_at))`, to its segment, inside one of its Europe/Paris time windows when it has some). Every column is additive over days and segments. |
| `rule_effectiveness(p_period_from, p_period_to, p_segment)`                            | `language sql stable` function, inlined by the planner | Per rule in force at some instant of `[p_period_from, p_period_to)` (or applied in it), of one segment when given: the sums of `rule_daily_stats_mv` over the whole Paris days before the day of the last refresh minus 15 minutes (`0012`), plus `rule_activity` live for the partial days at both ends and the days since the refresh. `average_basket_cents` (rounded half up, null without sales) and `usage_rate = sales / eligible_sales` (`numeric`, 4 decimals, null when nothing was eligible) are recomputed from the sums. Rules never in force in the period are left out; drafts and rules archived from draft always are.                                                                                                                             |
| `rule_effectiveness_live(...)`                                                         | same                                                   | The same figures computed entirely live: the reference the integration tests compare `rule_effectiveness` with.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `pricing_rule_effectiveness_v`                                                         | view                                                   | The same figures over all time, with the rule's name, kind, status and segment. A function rather than a view carries the period because the period must filter the receipts **before** the aggregation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `rule_daily_stats_mv`                                                                  | materialized view                                      | `rule_activity(-infinity, infinity)`: one row per Europe/Paris calendar day, rule and segment with at least one line or eligible receipt. A back-dated import into a day before the last refresh needs a refresh; later days are read live. The API adds the days without sale (`generate_series`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `rule_daily_stats_mv_rule_day_segment_uq (pricing_rule_id, sales_day, segment_code)`   | unique index                                           | Required by `refresh materialized view concurrently`; serves the daily trend of one rule.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `rule_daily_stats_mv_day_idx (sales_day)`                                              | index                                                  | The whole days of an effectiveness period, every rule at once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `materialized_view_refresh (view_name PK, refreshed_at)`                               | table                                                  | When each materialized view was last refreshed, exposed as `refreshedAt` and used in the daily report's ETag.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `refresh_rule_daily_stats()`                                                           | PL/pgSQL function                                      | Refreshes the view concurrently (readers keep the previous content, never blocked), records the start instant and returns it. Called by `POST /reports/refresh` and by the seed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `rule_uplift(p_rule_id, p_period_from, p_period_to, p_reference_from, p_reference_to)` | `language sql stable` function                         | Revenue after discounts of the products the rule targets (its product, or every product of its category; its segment only when it has one) in both periods, and `uplift_rate = (period − reference) / reference`, 4 decimals, null when the reference revenue is zero: the only place the rate is computed (numeric rounding, like `usage_rate`). A correlation, not a causal effect: season, weekdays, stock-outs, price changes and other rules on the same products move it too; it counts every line of those products, not only the discounted ones, and does not check that the rule was in force. The API asks for two periods of the same number of Paris days, so the totals compare as they are.                                                          |

Rates are `numeric` rounded to 4 decimals in SQL (`0.1234` = 12.34 %) and travel as JSON numbers;
money stays in integer cents. Summed over the rules, raw revenues exceed the revenue of the
discounted lines, since a stacked line counts whole for each of its rules; attributed revenues equal
it. Neither is the store revenue, which also holds the lines no rule discounted.

## Conventions

- **Money is an integer number of cents** (`integer`, up to 21 M€ per value). No floating point
  ever touches an amount; percentages are `numeric(5,2)` and the result is rounded once, with
  `round()` (half away from zero), when a discount is computed.
- **Instants are `timestamptz`** (stored in UTC). The **business time zone is `Europe/Paris`**:
  validity dates are entered as Paris midnights, and time windows are Paris **wall-clock** times
  (`time` without zone) so that a 17:00–19:00 happy hour stays 17:00–19:00 across the
  daylight-saving switch. The comparison is always
  `extract(isodow from sold_at at time zone 'Europe/Paris')` and
  `(sold_at at time zone 'Europe/Paris')::time`.
- **Validity is half-open**: `valid_from <= instant < valid_until`; `valid_until` null means
  open-ended. Half-open intervals chain without gaps or overlaps.
- **Time windows**: no row means “always”; `ends_at` may be `24:00` (a valid PostgreSQL `time`)
  so that a full day needs no midnight-crossing special case.
- Identifiers are `generated always as identity` (SQL standard, no hand-written ids by accident);
  `category` uses `smallint` because there will never be 32 k categories and the key is repeated
  in every product and rule.
- `null` only exists at the database boundary; the domain maps it to `undefined`.

## Constraints and why they exist

| Constraint                                                                                    | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `product_ean_ck` → `ean13_is_valid(ean)`                                                      | Rejects typos at the source. The function is `immutable strict parallel safe` SQL, so it can back a CHECK and be inlined.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `product_ean_uq`                                                                              | The EAN is the natural key scanned at the checkout.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `product_base_price_ck`, `sale_line_unit_price_ck`                                            | A free product is a data error, not a discount.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `pricing_rule_single_target_ck` (`num_nonnulls(product_id, category_id) = 1`)                 | A rule targets one product **or** one category, never both, never nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `pricing_rule_percentage_columns_ck`, `…_fixed_amount_columns_ck`, `…_buy_x_get_y_columns_ck` | One table for the three kinds (simple CRUD, one query for candidates) while keeping it impossible to store a percentage on a fixed-amount rule: each kind requires its columns and forbids the others.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `pricing_rule_percentage_range_ck` (`(0, 100]`)                                               | 0 % is a no-op, more than 100 % would pay the customer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `pricing_rule_amount_positive_ck`, `…_buy_quantity_ck`, `…_get_quantity_ck`                   | Same reasoning for the other kinds.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `pricing_rule_activity_ck`, `pricing_rule_activity_order_ck`                                  | A draft was never in force (no `activated_at`, no `archived_at`), an active rule has an `activated_at` and no `archived_at`, an archived rule has an `archived_at` (and an `activated_at` only if it ever ran), never before its activation. Set by the guarded status `UPDATE`; migration `0010` backfills them from `audit_log`, falling back on `created_at` / `updated_at` (an archived rule without audit counts as having run only if some line applied it). Limit of that fallback: an unaudited rule that was active but never matched a line is taken as archived from draft (`activated_at` null), so it reports 0 eligible receipts. Accepted: archived is terminal, the rule never discounted anything, and every change through the API is audited since `0005`. |
| `pricing_rule_period_ck` (`valid_until > valid_from`)                                         | An empty or reversed period is always a mistake.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `pricing_rule_priority_ck` (`0..1000`)                                                        | Bounded scale shared by the UI and the conflict resolution.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `pricing_rule_name_ck`, `…_description_ck`, `product_label_ck`, …                             | Length limits mirrored by the API validation; the database still refuses a bypass.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `pricing_rule_time_window_pk` (`rule, weekday, starts_at`)                                    | No duplicated window; it is also the index used to fetch a rule's windows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `pricing_rule_time_window_order_ck`                                                           | A window ends after it starts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `sale_line_total_ck`                                                                          | The discount can never exceed the gross amount: a price is never negative.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `line_total_cents` `generated always … stored`                                                | Computed once at write time, impossible to get out of sync, and directly summable by reports.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `audit_log_action_ck`                                                                         | Only the three DML verbs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `app_user_email_uq`, `app_user_email_ck` (lower-case, 3..254 chars, contains `@`)             | One account per e-mail; lower-casing in the database makes the uniqueness case-insensitive without a functional index. A duplicate answers 409.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `app_user_password_hash_ck` (`^scrypt$N$r$p$`)                                                | Only a self-describing scrypt hash can be stored: a clear-text password is refused by the database itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

## Indexes and the query each one serves

| Index                                                                                      | Query                                                                                                                         |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `product_category_idx (category_id)`                                                       | Products of a category; also the FK check when a category is deleted.                                                         |
| `pricing_rule_active_product_idx (product_id) where status = 'active'`                     | Price engine: active rules targeting the basket's products. Draft and archived rules never enter the index, so it stays tiny. |
| `pricing_rule_active_category_idx (category_id) where status = 'active'`                   | Price engine: active rules targeting the basket's categories.                                                                 |
| `pricing_rule_list_idx (status, priority desc, id)`                                        | Paginated rule list filtered by status, ordered by priority then id (stable order, keyset-friendly).                          |
| `sale_sold_at_idx (sold_at)`                                                               | Reports over a period. A BRIN index would be smaller on append-only data; a B-tree is kept while the volume is ~40 k rows.    |
| `sale_line_sale_idx (sale_id)`                                                             | Lines of a receipt and the `sale ⋈ sale_line` join; FK check on receipt deletion.                                             |
| `sale_line_product_idx (product_id)`                                                       | Per-product revenue and units; FK check on product deletion.                                                                  |
| `sale_line_applied_rule_rule_idx (pricing_rule_id, sale_line_id) include (discount_cents)` | Per-rule reports and the "never sold" delete guard (ADR 0012), both index-only. Only discounted lines have rows (about 18 %). |
| `audit_log_row_idx (table_name, row_id, occurred_at desc)`                                 | History of one row, newest first.                                                                                             |
| `rule_daily_stats_mv_rule_day_segment_uq (pricing_rule_id, sales_day, segment_code)`       | unique index                                                                                                                  | Required by `refresh materialized view concurrently`; serves the daily trend of one rule. |
| `rule_daily_stats_mv_day_idx (sales_day)`                                                  | index                                                                                                                         | The whole days of an effectiveness period, every rule at once.                            |

Deliberate gaps: `pricing_rule.product_id` / `category_id` only have **partial** indexes, so deleting
a product scans `pricing_rule` for non-active rules — acceptable because the rule table holds
hundreds of rows, not millions, and product deletions are rare. The `segment_code` foreign keys
are not indexed: three reference segments are never deleted.

## Triggers

- `pricing_rule_audit_trg` (`after insert or update or delete`, PL/pgSQL `audit_row_change()`):
  writes the before/after images as `jsonb`. The **actor** comes from
  `current_setting('oneprice.actor', true)`, which the API sets with
  `set_config('oneprice.actor', <user>, true)` inside the transaction: the value dies with the
  transaction, so a pooled connection never leaks an actor to the next request. Writing the audit
  in a trigger means no code path (API, psql, migration) can modify a rule without a trace.
- `pricing_rule_touch_updated_at_trg` (`before update`): `updated_at` is always the time of the
  last change, whoever made it. `version` is incremented by the API for optimistic locking.

## Migrations: plain SQL files and a tiny runner

The kata forbids an ORM; a migration library would add a DSL to learn and to defend for very
little. The runner ([`migration-runner.ts`](../back/shared/infrastructure/database/migrations/migration-runner.ts),
~70 lines) does exactly what matters:

- files `NNNN_snake_case.sql`, applied in lexical order;
- `schema_migrations(version, name, checksum, applied_at)`: an applied file whose **SHA-256**
  changed stops the run with an explicit error — applied migrations are immutable, a fix is a new
  migration;
- **one transaction per file** (PostgreSQL has transactional DDL): a failing migration leaves
  nothing behind and stays pending;
- `pg_advisory_lock` around the run, so two instances starting together never migrate twice.

Trade-offs accepted: no down migrations (roll forward instead, as in production), no
`create index concurrently` (it cannot run inside a transaction; a dedicated non-transactional
file convention would be added the day a big table needs it).

Commands: `pnpm db:migrate`, `pnpm db:seed`, `pnpm db:reset` (drop schema, migrate, seed). They
run with plain `node` (Node 24 type stripping) and read `DATABASE_URL` from `back/.env` when present.

## Seed

[`back/db/seed`](../back/db/seed) produces a realistic and **deterministic** data set in about
7 seconds: 12 categories, 2,160 products (French labels, valid EAN-13 starting with 3, prices from
0.69 € to 29.59 € growing with the pack size), 33 hand-written rules (loyalty −30 % on coffee,
2-for-1 yogurts, −1 € on detergents, weekend and 17:00–19:00 happy-hour windows, overlapping
priorities, stackable rules that chain, draft and archived rules, an active rule planned for
January 2027), 60,000 receipts in 8 Lyon-area stores between 2026-06-01 and 2026-11-30,
**300,170 lines and 54,986 applied rules**, about 1,200 of them stacked second on a line. These
are the figures every other page refers to.

- **Dated relative to the run.** The files are written as if the seed ran on Tuesday 2026-12-01:
  receipts up to the day before, active rules in force until 2027-03-01. `0001_clear.sql` computes
  a shift in whole weeks to the latest Tuesday 2026-12-01 + 7k that is not after the day of the run
  (Europe/Paris), and `pg_temp.seed_day` / `pg_temp.seed_at` translate every written date. Whole
  weeks keep the weekdays, so the time windows (happy hours Monday to Saturday 17:00–19:00,
  weekends) hit the same receipts and the lines are identical, only translated: the receipts end
  1 to 7 days before the run, the active rules are in force now and the reports' default 30 days
  are populated. The dates below are as written. `PGOPTIONS='-c oneprice.seed_today=2026-11-20'`
  pins the day of the run; a day after today is refused, since the daily view would then be
  refreshed before every sale and every report computed live. Tests name seeded instants as written through
  `db/testing/to-seed-instant.ts`.
- **Built for the US2 reports.** No rule is active before 2026-09-01: June to August is an
  undiscounted reference period for the uplift report. Several rules are never applied (drafts,
  archived rules, a January rule, a Friday-evening rule on a rarely bought product), so the
  reports show zeros. Segments are mixed (55 % standard, 35 % loyalty, 10 % pass).

- `setseed()`, and `now()` only through the whole-week shift: two runs in the same week produce
  byte-identical data, and runs in other weeks the same lines translated (a test checks the lines). `random()`
  is always drawn over an ordered subquery fenced with `offset 0`, so the values never depend on
  the execution plan.
- A line is priced like `POST /quotes` would have priced it ([ADR 0013](adr/0013-quote-rounding-and-stacking.md)):
  the **active** rules that matched at checkout time — target, segment, validity, Europe/Paris
  time window — are ranked, and the outcome kept is a non-stackable rule alone or the chain of
  the stackable ones (a recursive CTE computes each link on the amount left). Each applied rule is
  a `sale_line_applied_rule` row; `sale_line.discount_cents` is their sum (a test checks it).
- Bulk-load technique from the PostgreSQL manual: the `sale_line` and `sale_line_applied_rule`
  foreign keys are dropped and re-added around the insert (one validation pass instead of
  row-by-row trigger calls). Line ids are numbered in the seed (`overriding system value`, then
  `setval`) so that applied rules refer to their line without a round trip. Statistics are refreshed with `analyze` at the end so the first `EXPLAIN ANALYZE`
  is meaningful.
- `0007_app_users.sql` upserts two **demo-only** API accounts (see the README). `0001_clear`
  leaves `app_user` alone and the upsert is keyed on the e-mail, so re-seeding never wipes nor
  duplicates accounts (a test checks it).
- `0008_report_statistics.sql` refreshes `rule_daily_stats_mv`, so the daily report answers
  right after a seed.
