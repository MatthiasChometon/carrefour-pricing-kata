# 0023 — Slices read each other through published read models

- Status: Accepted, amended by [0026](0026-report-reads-published-views.md) (`report` reads published views too: the exception below is closed)
- Date: 2026-12-02

## Context

`POST /quotes` reads, in one query, the products and segments owned by `catalog` and the active rules owned by `pricing-rule`. It read their tables directly: renaming a column of `pricing_rule`, or storing the percentage differently, could break the price engine without any change in the `quote` slice. [ADR 0021](0021-slice-public-entry-points.md) closed the TypeScript side of the slice boundaries with `public.ts`; the SQL side was still open.

A runtime port (call `pricing-rule` to get the rules, then `catalog` to get the products) was rejected again for the reason given in ADR 0021: it costs extra round trips on the hottest path, and the candidate query must stay one statement.

## Decision

- **Each owning slice publishes a view**, created by migration `0013_published_read_models.sql`:
  - `pricing_rule_offer`, owned by `pricing-rule`: the active rules as the price engine reads them, with the percentage already in basis points so that no float reaches the money maths;
  - `pricing_rule_offer_window`, owned by `pricing-rule`: the weekly time windows of the rules;
  - `catalog_product` and `catalog_customer_segment`, owned by `catalog`.
- **The view is the contract.** The `quote` candidate query reads only these four views. The "in force at an instant" predicate it splices in is `offerInForceAt`, published by `pricing-rule` in its `public.ts`, and it too reads only `pricing_rule_offer` and `pricing_rule_offer_window`; the slice keeps `ruleInForceAt`, the same predicate over its own tables, for its rule list. A `comment on view` names the owner of each view.
- **A named, temporary exception: `report`.** It still reads tables of other slices directly, and this ADR does not change it (another change is reworking `report` at the same time):
  - in code, `PgReportedRuleDirectory.ruleExists` (`report/infrastructure/directory/pg-reported-rule-directory.ts`) and `RULE_STATS_SQL` (`report/infrastructure/reading/rule-stats.sql.ts`) read `pricing_rule`, and `PgReportedRuleDirectory.segmentExists` reads `customer_segment`;
  - in SQL, the reporting functions and views created by migrations 0009, 0011 and 0012 read `pricing_rule`, `pricing_rule_time_window` and `product`. Those migrations are released history and are never edited; a later migration can redefine the functions over published views.

  The code reads will move to published views in a follow-up change. Until then, the tables of `pricing-rule` and `catalog` are private to their owner **except towards `report`**.

- **Plain views, not materialized.** Each is a projection of one table, so PostgreSQL inlines it into the calling query: same plan, same partial indexes, still one round trip. Changing a view is a new migration, like any schema change ([ADR 0007](0007-plain-sql-migrations.md)).

## Consequences

- Towards `quote`, the owner can reshape its tables as long as it keeps its views; a breaking change to a view is visible in a migration and caught by the `quote` integration tests.
- The quote results, the query count and the plans are unchanged.
- `quote` reads no table of another slice: a breaking change to `pricing_rule`, `pricing_rule_time_window`, `product` or `customer_segment` reaches it only through a view, which its owner has to keep.
- Until the `report` follow-up lands, a change to `pricing_rule`, `pricing_rule_time_window`, `product` or `customer_segment` must still be checked against the `report` code and SQL listed above; the `report` integration tests catch a break.
