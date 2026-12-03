# 0026 — Report reads published views too

- Status: Accepted, amends [0023](0023-published-read-models.md)
- Date: 2026-12-03

## Context

[ADR 0023](0023-published-read-models.md) made `pricing-rule` and `catalog` publish SQL views and moved `quote` onto them, but left `report` as a named, temporary exception: its code (`PgReportedRuleDirectory`, `RULE_STATS_SQL`) read the `pricing_rule` and `customer_segment` tables, and its SQL functions and views from migrations 0009, 0011 and 0012 read `pricing_rule`, `pricing_rule_time_window` and `product`. A change to one of those tables could still break the reports without any change in `report`.

Those migrations are released: the runner refuses an edited one ([ADR 0007](0007-plain-sql-migrations.md), checksums in `back/db/testing/released-migration-checksums.constants.ts`). Their objects can only be redefined by a later migration.

## Decision

- **`pricing-rule` publishes `pricing_rule_reported`** (migration `0014_report_published_view.sql`): every rule, drafts included, with only the columns the reports read: `id`, `name`, `kind`, `status`, `segment_code`, `product_id`, `category_id`, `valid_from`, `valid_until`, `activated_at`, `archived_at`. Drafts stay in it because a report asked about a draft answers zeros, not "unknown rule". The time windows come from `pricing_rule_offer_window`, which 0013 already publishes for every rule.
- **The report code reads only views.** `RULE_STATS_SQL` joins `pricing_rule_reported`; `PgReportedRuleDirectory` reads `pricing_rule_reported` and `catalog_customer_segment`.
- **The reporting SQL is redefined, not kept as an exception.** `0014` runs `create or replace` on `rule_activity`, `rule_effectiveness_summed`, `rule_uplift` and `pricing_rule_effectiveness_v` with the same names, signatures and bodies; only the relations they read change (`pricing_rule_reported`, `pricing_rule_offer_window`, `catalog_product`). `rule_activity` keeps its schema-qualified names, which the refresh needs. `rule_daily_stats_mv`, its indexes and `materialized_view_refresh` are not recreated: the view stores a call to `rule_activity`, so its next refresh runs the new body. `rule_effectiveness`, `rule_effectiveness_live` and `refresh_rule_daily_stats` read no table of another slice and are unchanged.
- **Checked, not assumed.** On the seeded dataset (60,000 receipts, 300,170 lines), every report function, `pricing_rule_effectiveness_v` and `rule_daily_stats_mv` after a refresh give the same rows before and after `0014` (row-by-row hashes), and `EXPLAIN ANALYZE` gives the same plans, the aliases apart: the views are projections of one table, inlined by PostgreSQL. A refresh takes about 0.9 s before and after. The integration test `report/infrastructure/published-read-models.int.test.ts` pins the columns of `pricing_rule_reported` and fails if a report function or view reads `pricing_rule`, `pricing_rule_time_window`, `product` or `customer_segment` again.

## Consequences

- The exception of ADR 0023 is closed: every read of a table of another slice, by `quote` or by `report`, goes through a view its owner publishes. The tables of `pricing-rule` and `catalog` are private to their owner.
- `pricing-rule` now keeps three views; a change to `pricing_rule` must keep `pricing_rule_reported` too, and the `report` integration tests catch a break.
- Migrations 0009, 0011 and 0012 still show the old table reads: they are history. The live definitions are those of `0014`, and `docs/data-model.md` points to it.
- The same rule now holds the other way round: `report` owns `sale_line_applied_rule`, and the delete guard of `pricing-rule` ([ADR 0012](0012-delete-only-unused-drafts.md)) reads it through `report_rule_usage` (migration `0015_report_rule_usage_view.sql`: one row per rule that priced a sale line), pinned by `pricing-rule/infrastructure/published-read-models.int.test.ts`.
- The test setup of `report` still inserts rules and time windows into the tables of `pricing-rule`, through its builders or plain SQL: tests arrange data, the published views are read-only.
