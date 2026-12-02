# Architecture Decision Records

Each file records one significant decision in the format popularised by Michael Nygard: **context → decision → consequences**. Records are immutable once accepted; a changed mind is a new record that supersedes the old one.

| ADR                                                    | Decision                                                           | Status                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| [0001](0001-record-architecture-decisions.md)          | Record architecture decisions                                      | Accepted                                                            |
| [0002](0002-nestjs-on-express.md)                      | NestJS running on the Express adapter                              | Accepted                                                            |
| [0003](0003-hand-written-sql-no-orm.md)                | Hand-written SQL with `pg`, no ORM, no query builder               | Accepted                                                            |
| [0004](0004-vertical-slices-clean-architecture.md)     | Vertical slices, Clean Architecture inside each slice              | Amended by [0021](0021-slice-public-entry-points.md)                |
| [0005](0005-money-in-integer-cents.md)                 | Money in integer cents                                             | Accepted                                                            |
| [0006](0006-conflict-resolution-policy.md)             | Pricing rule conflict resolution policy                            | Partially superseded by [0013](0013-quote-rounding-and-stacking.md) |
| [0007](0007-plain-sql-migrations.md)                   | Plain SQL migrations with a small runner                           | Accepted                                                            |
| [0008](0008-jwt-roles-and-bff.md)                      | JWT with roles, token kept server-side by a BFF                    | Accepted                                                            |
| [0009](0009-problem-details-errors.md)                 | RFC 9457 Problem Details for every error                           | Accepted                                                            |
| [0010](0010-nextjs-and-shadcn-ui.md)                   | Next.js App Router with shadcn/ui, not MUI                         | Amended by [0017](0017-dashboard-charts-and-url-state.md)           |
| [0011](0011-rate-limiting.md)                          | Rate limiting with an in-memory store, keyed per client            | Accepted                                                            |
| [0012](0012-delete-only-unused-drafts.md)              | Hard-delete only unused drafts, archive everything else            | Amended by [0014](0014-one-row-per-applied-rule.md)                 |
| [0013](0013-quote-rounding-and-stacking.md)            | Quote rounding (half up, basis points) and stacking                | Accepted                                                            |
| [0014](0014-one-row-per-applied-rule.md)               | One row per rule applied to a sale line                            | Accepted                                                            |
| [0015](0015-sentry-turnstile-cloudflare.md)            | Sentry error reporting, Turnstile on login, Cloudflare client IP   | Accepted                                                            |
| [0017](0017-dashboard-charts-and-url-state.md)         | Recharts with a data table, back-office state in the URL           | Accepted                                                            |
| [0018](0018-container-images-and-load-test-profile.md) | Container images, compose stack and a load-test rate-limit profile | Accepted                                                            |
| [0019](0019-bigquery-export.md)                        | Closed daily rule statistics to BigQuery, a partition per day      | Accepted                                                            |
| [0020](0020-end-to-end-package.md)                     | A dedicated `e2e` package drives the production stack              | Accepted                                                            |
| [0021](0021-slice-public-entry-points.md)              | Slices meet through public entry points, shared stays technical    | Accepted                                                            |
| [0022](0022-object-oriented-domain-model.md)           | An object-oriented domain model, events published after the commit | Accepted                                                            |
| [0023](0023-published-read-models.md)                  | Slices read each other through published read models               | Amended by [0026](0026-report-reads-published-views.md)             |
| [0024](0024-back-architecture-fixes.md)                | Slices own their config, constraint problems, tests and vocabulary | Accepted                                                            |
| [0025](0025-front-feature-boundaries.md)               | Front features import only shared, checked by ESLint               | Accepted                                                            |
| [0026](0026-report-reads-published-views.md)           | Report reads published views too, its SQL redefined by a migration | Accepted                                                            |
