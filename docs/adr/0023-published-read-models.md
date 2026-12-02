# 0023 — Slices read each other through published read models

- Status: Accepted
- Date: 2026-12-02

## Context

`POST /quotes` reads, in one query, the products and segments owned by `catalog` and the active rules owned by `pricing-rule`. It read their tables directly: renaming a column of `pricing_rule`, or storing the percentage differently, could break the price engine without any change in the `quote` slice. [ADR 0021](0021-slice-public-entry-points.md) closed the TypeScript side of the slice boundaries with `public.ts`; the SQL side was still open.

A runtime port (call `pricing-rule` to get the rules, then `catalog` to get the products) was rejected again for the reason given in ADR 0021: it costs extra round trips on the hottest path, and the candidate query must stay one statement.

## Decision

- **Each owning slice publishes a view**, created by migration `0013_published_read_models.sql`:
  - `pricing_rule_offer`, owned by `pricing-rule`: the active rules as the price engine reads them, with the percentage already in basis points so that no float reaches the money maths;
  - `catalog_product` and `catalog_customer_segment`, owned by `catalog`.
- **The view is the contract; the tables stay private** to their owner. The `quote` candidate query reads only these views, plus the `ruleInForceAt` predicate that `pricing-rule` publishes in its `public.ts`. A `comment on view` names the owner of each.
- **Plain views, not materialized.** Each is a projection of one table, so PostgreSQL inlines it into the calling query: same plan, same partial indexes, still one round trip. Changing a view is a new migration, like any schema change ([ADR 0007](0007-plain-sql-migrations.md)).

## Consequences

- The owner can reshape its tables freely as long as it keeps its view; a breaking change to a view is visible in a migration and caught by the `quote` integration tests.
- The quote results, the query count and the plans are unchanged.
- `ruleInForceAt` still reads the time windows table of `pricing-rule`; it is code owned and published by that slice, so the dependency stays on the owner's side.
- `report` still reads the sales tables it owns and the rule kinds from `pricing-rule/public.ts`; publishing views for it is left until a second consumer appears.
