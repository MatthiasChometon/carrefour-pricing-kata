# 0024 — Slices own their configuration, constraint problems, test tables and vocabulary

- Status: Accepted
- Date: 2026-12-02

## Context

[ADR 0021](0021-slice-public-entry-points.md) moved the business code out of `shared` and closed the slices behind their `public.ts`. A review of the result still found `shared`, `auth`, `catalog`, `health` and `report` knowing more than their share:

- `shared` mapped the database constraints of every slice to problem codes, validated every slice's environment variables, truncated every table between tests, and kept test doubles beside production code;
- `report` published the kinds and statuses of `pricing-rule` as its own API, let the HTTP layer choose its request defaults, and had one reader port that also refreshed the view and told the closed days;
- `auth` normalised e-mails in two places and returned an OAuth response shape from its domain; `health` checked readiness in its controller;
- magic numbers (`64`, `366`, `1..50`, `31`, `404`, `409`) were written again where the limit was already named.

## Decision

- **Each slice registers what only it knows.** The problem filter of `shared` reads a registry of constraint problems that each slice module fills with its own constraint names. Each slice owns a section of the configuration (zod schema + typed section); `back/config/loadConfig` composes them and reports every problem at once. Each slice lists its tables in `testing/public.ts`; `clearTestData` truncates their union.
- **`shared` holds generic mechanisms only**: PostgreSQL error codes, a SQL `WHERE` builder with `LIKE` escaping (used by `catalog`), the per-user rate limit guard, `IsInstant` and `IsCalendarDay`, the `ErrorReporter` port in `application/ports`, and generic test doubles (`fixedClock`) in `shared/testing`.
- **`report` owns a published language.** `REPORTED_RULE_KINDS` and `REPORTED_RULE_STATUSES` (no `draft`: a draft never applied to a sale) are declared in the report domain; a contract test compares them with `pricing-rule/public.ts`, and the row mapper refuses an unknown word instead of publishing it. The report API no longer moves when the pricing-rule model does.
- **`report` has three ports**: `RuleReportReader` (figures), `ReportedRuleDirectory` (does a rule or segment exist) and `DailyStatsRefresher` (refresh, closed days). The closing delay and time zone of the closed days are named query parameters mirroring migration 0012, not a new migration.
- **Defaults and limits live in the domain.** The report use cases resolve the sort, order, page and ranking defaults; the DTOs and the OpenAPI texts are written from the same constants.
- **`auth`**: an `EmailAddress` value object is the only normalisation; the domain returns an `IssuedToken` and the controller maps it to the bearer response; the user row mapper checks the role; the hash-password CLI lives in `auth/cli`. **`health`**: a `CheckReadiness` use case.
- **Kept as they are**: the `pricing_rule_not_found` problem code of the report routes (renaming it would change the public API) and the pagination constants of `pricing-rule`, which is rewritten in parallel (the two slices may page differently, so they are not merged into `shared`).

## Consequences

- Adding a slice touches its own module, config section and test tables, not `shared`.
- A new rule kind fails the report contract test until the report decides how to publish it.
- Mappers and use cases gained small tests; the HTTP contract (`openapi.json`, the generated client) is unchanged.
