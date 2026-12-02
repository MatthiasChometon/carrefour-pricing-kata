# Back-end architecture fixes (shared, auth, catalog, health, report)

Follow-up of the architecture review, after the shared boundaries refactor (PR #17). `pricing-rule`
and `quote` are rewritten in parallel: only their shared side is touched here.

Decisions:

- Problem codes of database constraints: a registry in `shared`, filled by each slice module
  (Nest has no multi-provider); the filter reads it.
- Configuration: each slice owns its environment schema part and its config type; `loadConfig`
  composes them.
- Test data: `clearTestData` lives in the app-wide harness `back/testing/` and truncates the tables
  each slice declares in its `testing/public.ts`.
- Report: owns a published language for the reported rules (kinds, statuses), ports
  `DailyStatsRefresher` and `ReportedRuleDirectory` beside `RuleReportReader`.
- Left to the pricing-rule/quote rewrite: their clocks, list filters on the WHERE builder, their
  test tables and pagination constants. The `pricing_rule_not_found` code of the reports stays
  (public API).

Steps:

- [x] shared: Postgres error codes, parse-cidr in infrastructure, ErrorReporter port, test doubles
      out of `shared/application`, reserved members owned by HTTP, `fixedClock`
- [x] shared: constraint problem registry, SQL WHERE builder, per-user rate limit guard
- [x] config per slice, `placeholderConfig()`, auth throttlers composed by the root
- [x] test harness: `clearTestData` from slice tables, sign-in helper everywhere
- [x] auth: hash-password CLI, EmailAddress, IssuedToken, user row mapper, scrypt split
- [x] catalog: WHERE builder, response mappers, row mappers, id limits
- [x] health: CheckReadiness use case
- [x] report: vocabulary, ports, watermark, defaults, codes and constants, exporter cleanups
- [x] docs: ADR 0024, architecture, debrief, README
