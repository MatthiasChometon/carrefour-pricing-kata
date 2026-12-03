# OnePrice — pricing rules kata

Pricing rules management (percentage, fixed amount, buy X get Y) and SQL effectiveness reporting,
built for the _Carrefour BackEnd JavaScript SQL Kata_ ([`Instruction.md`](Instruction.md)).

## Approach

- **NestJS on the Express adapter.** The kata asks for Express; `@nestjs/platform-express` keeps
  Express underneath and adds dependency injection, guards, validation pipes, exception filters and
  Swagger, which raw Express would need hand-written glue for
  ([ADR 0002](docs/adr/0002-nestjs-on-express.md)).
- **Clean Architecture, sliced by feature.** The API is cut into vertical slices (`auth`,
  `catalog`, `health`, `pricing-rule`, `quote`, `report`, plus a technical `shared`), and each slice
  has the three layers of the brief: `domain/` (entities, value objects, use cases, ports; no
  framework, no SQL), `application/` (controllers, DTOs, OpenAPI), `infrastructure/` (PostgreSQL
  adapters, external services). The dependency rule and the slice boundaries are ESLint checks
  ([ADR 0004](docs/adr/0004-vertical-slices-clean-architecture.md),
  [ADR 0021](docs/adr/0021-slice-public-entry-points.md)).
- **Hand-written SQL, no ORM.** `pg` with parameterised queries; constraints, triggers, functions
  and a materialized view do the work the database is best at, and every plan is explained in
  [`docs/sql-optimisation.md`](docs/sql-optimisation.md)
  ([ADR 0003](docs/adr/0003-hand-written-sql-no-orm.md)).
- **Errors in one shape.** Every error is RFC 9457 `application/problem+json`
  ([ADR 0009](docs/adr/0009-problem-details-errors.md)).

**Where Express shows.** [`back/main.ts`](back/main.ts) creates a `NestExpressApplication`;
[`back/shared/application/http/configure.ts`](back/shared/application/http/configure.ts) registers
the Express middleware (client IP, helmet, `Cache-Control: no-store`, `415` for a non-JSON body,
`express.json` with a 128 KiB limit, `400` for a `__proto__` member); the error handling is the
global filter
[`back/shared/application/http/problem-details/problem-details.filter.ts`](back/shared/application/http/problem-details/problem-details.filter.ts).
That filter is the brief's "error handling middleware": an Express error middleware
`(err, req, res, next)` only sees what reaches `next(err)`, while a global Nest filter sits at the
same end of the chain and also catches what guards, pipes and controllers throw, so every error
leaves through one place.

## Scope and time

The kata suggests 3 hours. The MVP part, **US1** (rules CRUD with its business rules) and the
**core of US2** (SQL functions and views of rule effectiveness), is what those 3 hours cover. The
repository goes further: it was built over three days (1 to 3 December 2026) with an AI coding
assistant, and every choice is written down in the [ADRs](docs/adr/README.md) and the
[debrief](docs/debrief.md) so that it can be discussed.

**Beyond the kata**, grouped so they are easy to skip: Cloudflare Turnstile on login and client IP
behind Cloudflare, Sentry, k6 load profiles, Lighthouse budgets, visual regression baselines,
English and French, dark mode, and two equivalent CI pipelines (GitHub Actions and GitLab CI).

## Requirement → where to look

| Requirement (`Instruction.md`)                       | Where to look                                                                                                                                                                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| US1 — create, retrieve, update, delete pricing rules | [`back/pricing-rule/`](back/pricing-rule) (`domain/` aggregate and use cases, `application/controller.ts`); test [`pricing-rule.e2e.test.ts`](back/pricing-rule/pricing-rule.e2e.test.ts); [ADR 0012](docs/adr/0012-delete-only-unused-drafts.md)                  |
| US1 — percentage, fixed amount, buy-one-get-one      | [`back/pricing-rule/domain/discount/`](back/pricing-rule/domain/discount), applied by [`back/quote/domain/discount/`](back/quote/domain/discount); test [`quote.e2e.test.ts`](back/quote/quote.e2e.test.ts)                                                        |
| US2 — SQL views and reports of rule effectiveness    | [US2 SQL objects](#us2-sql-objects); [`back/report/`](back/report); test [`report.e2e.test.ts`](back/report/report.e2e.test.ts)                                                                                                                                    |
| RESTful API with Node.js and Express                 | [Where Express shows](#approach); [ADR 0002](docs/adr/0002-nestjs-on-express.md)                                                                                                                                                                                   |
| Clean Architecture (domain / application / infra)    | [ADR 0004](docs/adr/0004-vertical-slices-clean-architecture.md), [`architecture.md` §5.3](docs/architecture.md#53-inside-a-slice--the-dependency-rule-level-4), [`back/eslint.config.mts`](back/eslint.config.mts)                                                 |
| Comprehensive tests (unit, integration)              | [`docs/testing.md`](docs/testing.md); every criterion and its test in [`docs/acceptance-criteria.md`](docs/acceptance-criteria.md)                                                                                                                                 |
| Error handling (middleware)                          | [`problem-details.filter.ts`](back/shared/application/http/problem-details/problem-details.filter.ts), [ADR 0009](docs/adr/0009-problem-details-errors.md)                                                                                                         |
| PostgreSQL, complex SQL without ORM                  | [`back/db/migrations/`](back/db/migrations), [`candidate-query.sql.ts`](back/quote/infrastructure/query/candidate-query.sql.ts), [`rule-stats.sql.ts`](back/report/infrastructure/reading/rule-stats.sql.ts), [ADR 0003](docs/adr/0003-hand-written-sql-no-orm.md) |
| SQL query optimisation, explained                    | [`docs/sql-optimisation.md`](docs/sql-optimisation.md)                                                                                                                                                                                                             |
| Swagger / OpenAPI                                    | `/docs` on the API, committed [`back/openapi.json`](back/openapi.json) (CI fails when it drifts)                                                                                                                                                                   |
| JWT authentication                                   | [`back/auth/`](back/auth), [ADR 0008](docs/adr/0008-jwt-roles-and-bff.md); test [`auth.e2e.test.ts`](back/auth/auth.e2e.test.ts)                                                                                                                                   |
| SQL scripts for database setup                       | [`back/db/migrations/`](back/db/migrations), [`back/db/seed/`](back/db/seed), [`docs/data-model.md`](docs/data-model.md)                                                                                                                                           |
| Bonus — time-based rules (happy hour, weekend)       | weekly windows in Europe/Paris time: [`time-window.ts`](back/pricing-rule/domain/scope/time-window.ts), [`rule-in-force-at.ts`](back/pricing-rule/infrastructure/rule-in-force-at.ts)                                                                              |
| Bonus — customer segments                            | `customer_segment` (`standard`, `loyalty`, `pass`), `segmentCode` on rules, quotes and reports                                                                                                                                                                     |
| Bonus — prioritisation and conflict resolution       | [`rule-conflict-resolver.ts`](back/quote/domain/pricing/rule-conflict-resolver.ts), [ADR 0013](docs/adr/0013-quote-rounding-and-stacking.md)                                                                                                                       |
| Bonus — frontend                                     | [`front/`](front) (Next.js BFF), [Screens](#screens), [ADR 0010](docs/adr/0010-nextjs-and-shadcn-ui.md), Playwright in [`e2e/`](e2e)                                                                                                                               |
| Bonus — procedures, triggers, materialized views     | functions and `rule_daily_stats_mv` ([US2 SQL objects](#us2-sql-objects)); audit and deferred constraint triggers ([`data-model.md` › Triggers](docs/data-model.md#triggers))                                                                                      |
| Bonus — roles                                        | `pricing_manager` writes, `data_analyst` reads: [`roles.guard.ts`](back/auth/application/access-control/roles/roles.guard.ts)                                                                                                                                      |
| Bonus — logging for auditing                         | `audit_log` trigger with the JWT subject as actor (migrations `0005`, `0007`); pino request logs; domain events logged after commit                                                                                                                                |
| Bonus — performance (caching, SQL)                   | report ETags and `Cache-Control`, materialized view + live hybrid, one-query candidates: [`docs/sql-optimisation.md`](docs/sql-optimisation.md), [`docs/performance.md`](docs/performance.md)                                                                      |
| Bonus — Docker                                       | [`docker-compose.yml`](docker-compose.yml), [`back/Dockerfile`](back/Dockerfile), [`front/Dockerfile`](front/Dockerfile), [ADR 0018](docs/adr/0018-container-images-and-load-test-profile.md)                                                                      |
| Bonus — data migration strategy                      | [Migrations as the strategy demo](#migrations-as-the-strategy-demo)                                                                                                                                                                                                |
| Bonus — BigQuery                                     | `POST /reports/exports`, [`back/report/infrastructure/bigquery/`](back/report/infrastructure/bigquery), [ADR 0019](docs/adr/0019-bigquery-export.md)                                                                                                               |

Each requirement with the criteria and tests that prove it:
[`acceptance-criteria.md` › Traceability](docs/acceptance-criteria.md#traceability-kata-requirement--implementation--proof).

## Documentation

| Read                                                         | For                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| [`docs/README.md`](docs/README.md)                           | The index of every document                                               |
| [`docs/architecture.md`](docs/architecture.md)               | Goals, building blocks, runtime views, domain model, glossary             |
| [`docs/debrief.md`](docs/debrief.md)                         | Decisions and trade-offs, known limits, a 5-minute demo, likely questions |
| [`docs/acceptance-criteria.md`](docs/acceptance-criteria.md) | Given / When / Then criteria, each with its test                          |
| [`docs/adr/`](docs/adr/README.md)                            | One record per architecture decision                                      |
| [`docs/sql-optimisation.md`](docs/sql-optimisation.md)       | Query design, `EXPLAIN (ANALYZE, BUFFERS)`, indexes kept and rejected     |
| [`docs/operations.md`](docs/operations.md)                   | Settings of the API and the web app, containers, CI                       |

## Requirements

- Node.js 22.12+ (24 recommended, see `.nvmrc`) and pnpm 11 (`corepack enable`)
- Docker (PostgreSQL 17)

## Quick start

The whole app (database with demo data, API, web) in one command, with Docker only: no `.env`, no
Cloudflare account.

```sh
pnpm demo:up     # stop with: pnpm demo:down
# without pnpm:
docker compose -p oneprice-demo -f docker-compose.yml -f devops/compose.non-prod.yml -f docker-compose.demo.yml --profile seed up -d --build --wait
```

Then open <http://localhost:3000> and sign in with a [demo user](#demo-users). The API answers on
<http://localhost:4010>, with Swagger UI on <http://localhost:4010/docs> (get a bearer token from
`POST /auth/token`, then **Authorize**). The demo runs in its own compose project
(`oneprice-demo`), so its seed never touches the development database.

The demo overlay ([`docker-compose.demo.yml`](docker-compose.demo.yml)) runs the API with
`NODE_ENV=test` and `TURNSTILE_ENABLED=false`, builds the web image with Cloudflare's always-pass
test site key and `NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS=true`, turns Swagger UI on and uses a
public signing key. Never deploy it: the production-like stack (`pnpm stack:seed`, real Turnstile
keys) is described in [`docs/operations.md`](docs/operations.md#containers).

### Development

```sh
cp .env.example .env            # Docker Compose (PostgreSQL)
cp back/.env.example back/.env  # API settings, JWT_SECRET left empty on purpose
# Fill JWT_SECRET in back/.env with the output of:
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
pnpm install
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm --filter @oneprice/back dev           # API on http://localhost:4010, Swagger UI on /docs

cp front/.env.example front/.env.local     # then copy JWT_SECRET from back/.env
pnpm --filter @oneprice/front dev          # web on http://localhost:3000
```

The API validates its environment at startup and refuses to start with a clear message when a
variable is missing or invalid (for instance a `JWT_SECRET` shorter than 32 characters). Swagger UI
is off in production unless `SWAGGER_ENABLED=true`; readiness is on `/health/ready`. Every setting
is listed in [`docs/operations.md`](docs/operations.md).

## Tests

```sh
pnpm test                                       # unit tests of back and front: no database, no Docker
pnpm --filter @oneprice/back test:integration   # SQL and HTTP tests on a real PostgreSQL (pnpm db:up first)
pnpm e2e                                         # Playwright against the built stack (see docs/testing.md)
```

`test:integration` **drops and recreates** its own database (`oneprice_test`) on every run; set
`TEST_DATABASE_NAME` (a lower-case name with a `test` segment) to run two suites side by side, e.g.
`TEST_DATABASE_NAME=oneprice_test_mine pnpm --filter @oneprice/back test:integration`. The pyramid,
the browser tests and the budgets are in [`docs/testing.md`](docs/testing.md); the load tests
(`pnpm load:up`, then `pnpm load:smoke` and the other profiles) in
[`docs/performance.md`](docs/performance.md).

## US1 — the pricing rule API

A rule is a **draft** until it is activated, then **active** until it is archived; only an unused
draft can be deleted, everything else is archived so that past sales keep pointing at the rule they
used ([ADR 0012](docs/adr/0012-delete-only-unused-drafts.md)). Writes need the `pricing_manager`
role; reads are open to both roles.

| Route                                                | What it does                                                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /pricing-rules`                                | Creates a draft (`201` + `Location`); `422` with the field errors of an invalid rule                                                                    |
| `GET /pricing-rules?status&kind&segmentCode&…`       | Lists the rules, filtered, sorted and paged                                                                                                             |
| `GET /pricing-rules/{id}`                            | One rule, with its time windows, `version` and the active rules that can beat it (`shadowing`)                                                          |
| `PATCH /pricing-rules/{id}`                          | Changes the fields sent; the body's `version` must match (`409 stale_version` otherwise)                                                                |
| `DELETE /pricing-rules/{id}`                         | Deletes an unused draft (`204`), `409 pricing_rule_not_deletable` otherwise                                                                             |
| `POST /pricing-rules/{id}/activate`, `/archive`      | Lifecycle transitions; the pricing fields of an active rule are frozen. Activation returns the `shadowing` too, and never refuses a shadowed rule       |
| `GET /pricing-rules/{id}/history?page&pageSize`      | Who changed the rule or its time windows, when, and each field before and after, newest first ([ADR 0028](docs/adr/0028-rule-shadowing-and-history.md)) |
| `POST /quotes`                                       | Prices a basket at an instant and explains which rule won each line; stores nothing                                                                     |
| `GET /products`, `/categories`, `/customer-segments` | The catalogue a rule targets                                                                                                                            |
| `POST /auth/token`                                   | Issues a 15-minute bearer token for a demo user                                                                                                         |

**Price engine** (`POST /quotes`, a back-office simulator): the candidate rules come from one SQL
query whatever the basket size (product or category, segment, validity, Paris time windows across
DST). Each non-stackable rule alone and the chain of the stackable ones are compared as whole
outcomes: the highest leader priority wins, even when it gives a smaller discount; at equal priority
the largest discount, then the lowest id. Every rule is evaluated per line, so a category "buy 2 get
1" counts the units of one product: 3 juices get one free, 2 juices and a soda get nothing. Money is
integer cents end to end, percentages in basis points rounded half up
([ADR 0013](docs/adr/0013-quote-rounding-and-stacking.md)). The segment defaults to `standard`.

## US2 SQL objects

The analyst can query the database directly; the API routes call the same objects.

| Object                                                                  | Kind              | Answers                                                                                                       |
| ----------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------- |
| `rule_effectiveness(from, to, segment)`                                 | function          | Per rule: lines, units, raw and attributed revenue, discount, sales, average basket, usage rate over a period |
| `pricing_rule_effectiveness_v`                                          | view              | The same, all time, with the rule's name, kind and status                                                     |
| `rule_daily_stats_mv`                                                   | materialized view | Daily totals per Europe/Paris day, rule and segment, refreshed concurrently                                   |
| `refresh_rule_daily_stats()`                                            | function          | Refreshes the materialized view (`POST /reports/refresh`, `pnpm db:seed`)                                     |
| `rule_uplift(rule, from, to, reference_from, reference_to)`             | function          | Revenue of the targeted products against a reference period                                                   |
| `rule_activity`, `rule_effectiveness_live`, `rule_effectiveness_summed` | functions         | The building blocks: per-line activity, the live part and the summed part of the hybrid                       |

```sh
docker compose exec postgres psql -U oneprice -d oneprice -c "
  select r.name, e.lines, e.revenue_cents, e.discount_cents, e.usage_rate
  from rule_effectiveness(now() - interval '30 days', now()) e
  join pricing_rule_reported r on r.id = e.pricing_rule_id
  order by e.revenue_cents desc limit 5;"
```

| Route                                                         | What it answers                                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET /reports/rules/effectiveness?from&to&segmentCode&kind&…` | The effectiveness table, sorted on raw or attributed revenue, discount, units or usage, paged           |
| `GET /reports/rules/top?metric&limit&from&to`                 | The best and worst rules on a metric, the attributed revenue by default                                 |
| `GET /reports/rules/{id}/daily?from&to`                       | Daily trend from the materialized view, zeros included, with `refreshedAt`                              |
| `GET /reports/rules/{id}/uplift?from&to&referenceFrom&…`      | Uplift against the period just before by default (a correlation, not a causal effect)                   |
| `POST /reports/refresh`                                       | Refreshes the materialized view (`pricing_manager`, `204`)                                              |
| `POST /reports/exports`                                       | Exports the closed days to BigQuery, a partition per day ([ADR 0019](docs/adr/0019-bigquery-export.md)) |

Periods are half-open `[from, to)`, 30 days back by default, 366 days at most; rates are decimals
rounded to 4 places. The effectiveness report sums the materialized view over the whole days of the
period and computes only the partial days and the days since the last refresh live: about 10 ms in
SQL on the [seed](docs/data-model.md#seed) for a week to six months. Reports answer with a weak
ETag (`304` when nothing changed). A stacked line credits each of its rules with its own discount
([ADR 0014](docs/adr/0014-one-row-per-applied-rule.md)). Its total counts whole in each rule's raw
`revenueCents`, and is split between them in `attributedRevenueCents`, pro rata of their discounts and
exact in cents, so attributed revenues add up to the revenue of the discounted lines; the top/flop
ranks on them unless told otherwise ([ADR 0027](docs/adr/0027-attributed-revenue-and-uplift-limits.md)).

The uplift compares two periods of the same number of Paris days (the API refuses others), so the
totals compare as they are. It is a correlation, not the effect of the rule: season, weekdays and
holidays, stock-outs, price changes and other rules on the same products move it too; it counts every
line of the targeted products, not only those the rule discounted, and does not check that the rule
was in force during the period nor out of force during the reference.

## Migrations as the strategy demo

The migrations in [`back/db/migrations/`](back/db/migrations) are forward-only plain SQL, applied
in order by a small runner with a checksum per file and an advisory lock
([ADR 0007](docs/adr/0007-plain-sql-migrations.md)). A released file is never edited (a test pins
the checksums); a change of mind is a new file. Two changes of mind are kept on purpose, as the
"data migration strategy" bonus:

- **expand → backfill → contract** ([ADR 0014](docs/adr/0014-one-row-per-applied-rule.md)): a sale
  line first held one applied rule in a column (`0004`). `0008` creates `sale_line_applied_rule`,
  copies every line's rule into it, switches the readers, then drops the old column; an
  inconsistent row aborts the whole file.
- **replace a released object**: the reports of `0009` are redefined by `0011` (materialized view
  - live hybrid) and `0012` (refresh watermark), then `0014` points them at published views, each
    time with `create or replace` and the same signatures, so the API never noticed. `0016` adds a
    column, which `create or replace` cannot: it drops and recreates them in its one transaction.

Both are tested on real data (`back/db/schema/*-backfill.int.test.ts`).

## Screens

`front/` is a Next.js 16 back-office (React 19, Tailwind v4, shadcn/ui, next-intl in English and
French). It is also the **BFF**: the browser never sees the API token, kept in an httpOnly cookie.

| Screen          | Route                            | What it does                                                                    |
| --------------- | -------------------------------- | ------------------------------------------------------------------------------- |
| Rules           | `/rules`                         | Filters (status, kind, segment), server-side sort and pages, all in the URL     |
| Rule            | `/rules/{id}`                    | Discount, target, validity and time windows; activate, archive or delete        |
| New / edit rule | `/rules/new`, `/rules/{id}/edit` | API field errors on their fields, `version` for optimistic concurrency          |
| Simulator       | `/simulator`                     | Prices a basket at a Paris instant (`POST /quotes`) and explains each line      |
| Reports (US2)   | `/reports`                       | Top/flop, effectiveness table, daily trend with a data table, uplift, freshness |

Both roles reach every screen; only a pricing manager sees what writes, and the Server Action and
the API check the role again. Why Recharts and URL state:
[ADR 0017](docs/adr/0017-dashboard-charts-and-url-state.md).

## Contributing

Commits follow the Angular convention in English: `type(scope): subject`, where the scope is a
package (`back`, `front`, `e2e`, `devops`), a back slice or area (`auth`, `catalog`,
`pricing-rule`, `quote`, `report`, `shared`, `db`) or a documentation area (`docs`, `adr`,
`plans`), for instance `feat(report): add the uplift route`. One concern
per commit; no fixup commit is merged. Settings are checked with zod at startup (`env`), request
bodies with class-validator (DTOs), as explained in
[`architecture.md`](docs/architecture.md#9-cross-cutting-concepts).

## Demo users

> **Demo only.** These accounts and passwords are public and exist only in the seed, for local
> evaluation. Never seed them in a real environment.

| Role              | E-mail                     | Password                |
| ----------------- | -------------------------- | ----------------------- |
| `pricing_manager` | `manager@oneprice.example` | `demo-manager-password` |
| `data_analyst`    | `analyst@oneprice.example` | `demo-analyst-password` |

Get a token with `POST /auth/token` (`{ "email", "password", "captchaToken" }`; with the Turnstile
test secret of `back/.env.example` any non-empty `captchaToken` passes), then send
`Authorization: Bearer <accessToken>`. Another hash for the seed:
`pnpm --filter @oneprice/back auth:hash-password <password>`.
