# Debrief notes

Notes for the review interview: the story, the choices and what they cost, a 5-minute demo, and short answers to the questions likely to come up. Details live in the [ADRs](adr/README.md), [`architecture.md`](architecture.md), [`sql-optimisation.md`](sql-optimisation.md) and [`acceptance-criteria.md`](acceptance-criteria.md).

## 1. Business context

**OnePrice**, an imagined head-office tool of the kata's Digital Factory Merchandise team. Pricing rules are set up centrally and applied at the checkout, then measured.

| Persona             | Role in the API   | Needs                                                                                        |
| ------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| **Pricing manager** | `pricing_manager` | Create, edit, activate and archive pricing rules; simulate a basket before going live (US1)  |
| **Data analyst**    | `data_analyst`    | Read the rules; measure which ones sell (effectiveness, top/flop, daily trend, uplift) (US2) |

The model follows a retailer's reality: products in categories, three customer segments (`standard`, `loyalty` for the Carrefour card, `pass` for Carrefour Pass), rules targeting a product **or** a category, optional segment, validity period, Paris time windows (happy hour 17:00–19:00, weekends), priority and `stackable`. Sales and sale lines record what was really applied: they are the raw material of the reports.

## 2. Key design decisions

| Decision                                                                                                                 | Why                                                                                                                                                                           | Trade-off / rejected alternative                                                                                                                                                                                             | ADR                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| NestJS on `@nestjs/platform-express`                                                                                     | The kata imposes Express; Nest adds DI, guards, pipes, filters and Swagger without hand-rolled glue                                                                           | Raw Express: every one of those pieces to write and defend. Nest stays out of `domain/` (wired with `useFactory`)                                                                                                            | [0002](adr/0002-nestjs-on-express.md)                                                            |
| `pg` + hand-written parameterised SQL                                                                                    | The SQL is what is graded; full control of each plan                                                                                                                          | ORM / query builder rejected (hides the SQL). Cost: mappers and explicit transactions, covered by integration tests on a real PostgreSQL                                                                                     | [0003](adr/0003-hand-written-sql-no-orm.md)                                                      |
| Vertical slices × `domain` / `application` / `infrastructure`                                                            | Clean Architecture per feature; a slice reads top to bottom                                                                                                                   | Layer-first folders rejected (they scatter one feature across the tree). The dependency rule is an ESLint `no-restricted-imports` check                                                                                      | [0004](adr/0004-vertical-slices-clean-architecture.md)                                           |
| Money as integer cents                                                                                                   | No floating point error, ever                                                                                                                                                 | Floats rejected (0.10 is not exact); `numeric` exact but a string in `pg` and slower. Formatting only at the UI edge                                                                                                         | [0005](adr/0005-money-in-integer-cents.md)                                                       |
| Plain SQL migrations + small runner (checksum, advisory lock, one transaction per file)                                  | Reviewable SQL, no tool magic; data migrations are just SQL                                                                                                                   | No down migrations: forward-only, fixes are new files                                                                                                                                                                        | [0007](adr/0007-plain-sql-migrations.md)                                                         |
| Short HS256 JWT (15 min) with roles; the front holds it in an httpOnly cookie (BFF)                                      | Meets "JWT-based auth" simply; the browser never sees the token                                                                                                               | No refresh token or revocation list; in production the group's OIDC (RS256, JWKS) would replace the local issuer, only the guard changes                                                                                     | [0008](adr/0008-jwt-roles-and-bff.md)                                                            |
| RFC 9457 problem+json from one global filter                                                                             | One error shape; typed domain errors map to statuses; SQLSTATE mapped (`23505` → 409, `23503`/`23514` → 422)                                                                  | —                                                                                                                                                                                                                            | [0009](adr/0009-problem-details-errors.md)                                                       |
| Throttling: login per IP and per account, report refresh per user                                                        | Brute force and refresh storms                                                                                                                                                | In-memory store: per instance; a shared store (Redis) would be needed behind several instances                                                                                                                               | [0011](adr/0011-rate-limiting.md)                                                                |
| Delete only unused drafts; an active rule's pricing fields are frozen                                                    | A sale must keep pointing at the rule it used; history stays true                                                                                                             | `on delete set null` rejected (loses the attribution). Changing an active discount = archive + new rule                                                                                                                      | [0012](adr/0012-delete-only-unused-drafts.md)                                                    |
| Conflict resolution compares **outcomes**                                                                                | The manager's priority is an override; at equal priority the customer gets the better outcome                                                                                 | "Non-stackable winner first" (0006) let a low-priority rule cancel the manager's order; "always the best for the customer" removes the override                                                                              | [0006](adr/0006-conflict-resolution-policy.md) → [0013](adr/0013-quote-rounding-and-stacking.md) |
| One row per applied rule (`sale_line_applied_rule`) + deferred constraint trigger                                        | Stacked lines credit each rule; sum of parts = line discount, checked at commit                                                                                               | Array/`jsonb` rejected (no foreign key, reports would unnest). Migration done expand → backfill → switch → contract                                                                                                          | [0014](adr/0014-one-row-per-applied-rule.md)                                                     |
| Reports: SQL functions + a hybrid of a materialized view (whole Paris days) and live data (the rest)                     | Fast on the [seed](data-model.md#seed)'s 300k lines yet exact to the second; `refresh … concurrently` never blocks readers                                                    | A view cannot take a period (its totals are already summed); a pure MV is stale between refreshes. Cost: two paths, proved equal row for row by tests (criterion 9.8e)                                                       | [`sql-optimisation.md`](sql-optimisation.md#rule-effectiveness-reports-us2-l6)                   |
| Reports: an attributed revenue per rule next to the raw one; the top/flop ranks on it by default                         | A stacked line counted whole for each of its rules, so stackable rules climbed the top on shared sales (raw sums 1.7 % above the revenue of the discounted lines on the seed) | Equal shares or application order rejected: pro rata of each rule's discount, exact in cents by largest remainder. Raw revenue kept for the lines a rule touched; refresh and page times unchanged on the seed               | [0027](adr/0027-attributed-revenue-and-uplift-limits.md)                                         |
| Sentry for unexpected 5xx only, Turnstile on login (fail closed), client IP from Cloudflare or trusted proxies           | Real-world edge without trusting forged headers                                                                                                                               | Turnstile down = no login (503 + `Retry-After`), chosen over letting bots in                                                                                                                                                 | [0015](adr/0015-sentry-turnstile-cloudflare.md)                                                  |
| Object-oriented domain model: `PricingRule` aggregate, value objects, `BasketPricer` and `RuleConflictResolver` services | The invariants live in one class per concept, which cannot be built in an illegal state; the SQL guards only refuse races                                                     | Functions over records were simpler but left the rules a convention. Cost: snapshot mapping in the repository                                                                                                                | [0022](adr/0022-object-oriented-domain-model.md)                                                 |
| Domain events published in process, after the commit, logged with pino; the audit trigger kept                           | A rolled-back change is never announced; nothing outside the API reacts yet                                                                                                   | Broker or outbox rejected: infrastructure without a consumer. Events are not the audit trail: the trigger also sees changes made outside the API                                                                             | [0022](adr/0022-object-oriented-domain-model.md)                                                 |
| `quote` reads published SQL views of `pricing-rule` and `catalog`                                                        | The owner can reshape its tables; the view is the contract                                                                                                                    | A runtime port rejected: extra round trips on the hottest path. Plain views are inlined, so the plan is unchanged                                                                                                            | [0023](adr/0023-published-read-models.md)                                                        |
| `report` reads published views too; migration 0014 redefines its SQL functions over them                                 | The exception left by 0023 is closed: neither `quote` nor `report` reads a table of `pricing-rule` or `catalog`                                                               | Keeping the released SQL as an exception rejected: `create or replace` with the same bodies gives the same rows and plans on the seed, checked before and after                                                              | [0026](adr/0026-report-reads-published-views.md)                                                 |
| Shadowing warning and rule history, read by `pricing-rule`                                                               | A rule can be active and never apply; who changed a rule was only in `audit_log`                                                                                              | The resolver stays in `quote` (importing it is a cycle): its precedence is rewritten in `pricing-rule`, tied by an e2e test against `POST /quotes`. "Fully shadowed" only when one rule beats it everywhere; otherwise "may" | [0028](adr/0028-rule-shadowing-and-history.md)                                                   |
| Front: Next.js 16 + shadcn/ui                                                                                            | Accessible Radix primitives, code owned in the repo                                                                                                                           | MUI rejected (Emotion needs client components, larger runtime hurts LCP)                                                                                                                                                     | [0010](adr/0010-nextjs-and-shadcn-ui.md)                                                         |
| Front features import only `shared/`, never each other; `shared/` imports no feature                                     | Same slices as the API, with the boundary checked by ESLint instead of by review                                                                                              | A shared vocabulary (`shared/catalog`, `shared/pricing-vocabulary`, `shared/session`) instead of cross-feature imports; per-feature `public.ts` rejected for a front whose shared parts are reference data                   | [0025](adr/0025-front-feature-boundaries.md)                                                     |

## 3. Scope and time

The kata asks for about 3 hours. They cover US1 (rules CRUD, lifecycle, validation, the price
engine) and the core of US2 (the effectiveness SQL functions and their indexes). The rest was built
over three days, 1–3 December 2026, and is listed so it can be judged apart:

- **Beyond the kata:** the Next.js back-office (rules, simulator, reports, en/fr, dark mode), the
  Playwright suite with visual baselines and Lighthouse budgets, k6 load tests, the hybrid
  materialized view, the BigQuery export, Sentry, Turnstile and the Cloudflare edge, container
  images, and two equivalent CI pipelines (GitHub and GitLab).

## 4. Known limits, honestly

- **Node 22.12+**, not 18: 18 and 20 are out of support. It still satisfies "18+".
- **Gaps in tests** are listed in [`acceptance-criteria.md` › Gaps](acceptance-criteria.md#gaps): the migration advisory lock under two concurrent runners and the graceful shutdown are not tested.
- `POST /quotes` is a **simulator**: it writes nothing and no till calls it. Recording real sales would need an idempotent `POST /sales`.
- Throttling counters live in memory, per instance; several instances would need a shared store.
- The BigQuery export is synchronous: a month is 31 load jobs, better run from the command line ([ADR 0019](adr/0019-bigquery-export.md)).
- The k6 budgets run in CI as a smoke test only; the load, spike, stress and soak runs are manual ([`performance.md`](performance.md)).

## 5. With more time

1. Test the two gaps above (concurrent migrators, shutdown closing the pool).
2. Named prepared statements for the quote query: planning (~3 ms) costs more than execution (~0.9 ms) today.
3. OIDC instead of the local token issuer; a Redis store for throttling.
4. Rule simulation over past sales ("what would this rule have cost last month?") reusing the report functions.
5. The BigQuery export as a background job with a status resource, if exports grow.
6. Separate SQL roles: a read-only one for analysts querying the report views directly.

## 6. Five-minute demo

Setup before the interview (see the root [README](../README.md#quick-start)):

```sh
cp .env.example .env && cp back/.env.example back/.env   # then fill JWT_SECRET
pnpm install
pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm --filter @oneprice/back dev                          # API on http://localhost:4010
```

Scenario, from Swagger UI at `http://localhost:4010/docs` (or `curl`):

1. **Log in** (30 s). `POST /auth/token` as `manager@oneprice.example` / `demo-manager-password`, any `captchaToken` (Turnstile test secret). Authorise Swagger with the `accessToken`. Show a wrong password: `401` problem+json, same answer as an unknown e-mail.
2. **US1** (1 min 30). `GET /pricing-rules?status=active&pageSize=5`: paging and total. `POST /pricing-rules` a 15 % loyalty rule on a category → `201` draft, `Location`. Post it again with `percentageOff: 101` → `422 percentage_out_of_range`. `POST …/activate` with the version, then `PATCH` it with `{ "version": 2, "kind": "percentage", "percentageOff": 20 }` (without `version` and `kind` it is a `400`) → `409 pricing_rule_frozen`: archive and recreate instead. A `409 stale_version` needs a stale `version`, e.g. `1` after the activation.
3. **Price engine** (1 min 30). `POST /quotes` with a few product ids from the active rules, once for `standard` and once for `loyalty`, then on a happy-hour product (Monday to Saturday, 17:00–19:00 Paris time) without `at`, i.e. now, and with `at` set to 17:30 and 20:00 of a weekday: the rules applied change, each line shows base, discount, total and the rules.
4. **US2** (1 min). Log in as `analyst@oneprice.example` / `demo-analyst-password`. `GET /reports/rules/top?limit=5` (ranked on the attributed revenue), then `GET /reports/rules/{id}/daily` and `/uplift` for the winner. Send the daily trend's `ETag` back in `If-None-Match` → `304`. Try `POST /reports/refresh` → `403` (manager only).
5. **Proof** (30 s). `pnpm test` (unit, seconds) and point at the CI workflow and [`acceptance-criteria.md`](acceptance-criteria.md): every criterion names its test.

## 7. Likely questions, short answers

**Why SQL without an ORM, and how do you avoid injection?**
The kata grades the SQL. Every value is a `$n` parameter; the dynamic parts are allow-listed columns or `$n`-parameterised filters. Rows are mapped to domain objects by small tested mappers. Invariants live twice: in the domain for clear messages, as named constraints in PostgreSQL as the last line of defence.

**Where are the Clean Architecture boundaries, and what enforces them?**
Each slice has `domain/` (entities, use cases, ports as abstract classes; no Nest, no `pg`), `application/` (controllers, DTOs, mappers) and `infrastructure/` (`pg` adapters). Dependencies point inwards. ESLint `no-restricted-imports` fails CI on a wrong import. Domain tests run with in-memory fakes, no Nest and no database. Slices meet only through `public.ts`, and `shared` offers mechanisms that each slice fills in: its constraint problem codes, its configuration section, its test tables. The report keeps its own words for rule kinds and statuses, held in step with `pricing-rule` by a contract test ([ADR 0021](adr/0021-slice-public-entry-points.md), [ADR 0024](adr/0024-back-architecture-fixes.md)).

**How are conflicts between rules resolved?**
SQL returns the candidates: active, on the product or its category, for no segment or the requested one, in period and in a Paris time window. The domain then compares outcomes: each non-stackable rule alone, and the chain of all stackable rules in rank order, each on what is left. Highest leader priority wins, even with a smaller discount; at equal priority the largest total discount, then the lowest leader id. A line never goes below zero ([ADR 0013](adr/0013-quote-rounding-and-stacking.md), tested as a table in `rule-conflict-resolver.test.ts`). Every rule is evaluated per line, buy X get Y included: a category "buy 2 get 1" never combines two different products, so each discount belongs to one receipt line; pooling units across lines would be a new policy ([ADR 0013, clarification](adr/0013-quote-rounding-and-stacking.md#clarification-2026-12-03)).

**Rounding?**
Integer cents everywhere. Percentages are converted to basis points and computed with `BigInt`, rounded half up to the cent, so they stay exact beyond 2^53. Stacked percentages apply to what is left, so the parts always add up to the line discount. Half-even was rejected: fairer over millions of lines, but surprising on a receipt.

**Why does k6 call the API and not the BFF?**
The API is the shared, stateful part that every page ends in; its budgets leave the BFF the rest of the 1 s navigation budget. The BFF's own render is measured by Lighthouse and the Playwright interaction-latency spec, and a k6 script through it would have to replay Server Action ids that change at each build ([`performance.md`](performance.md#scope-the-api-not-the-bff)).

**Concurrency?**

- Optimistic locking: each rule has a `version`; `UPDATE … where id = $1 and version = $2` writes nothing if someone else got there first → `409 stale_version`. Tested with two simultaneous patches.
- Status changes are guarded in the same statement (`where status in (…)`).
- Deleting a draft is guarded by the version it was read at and by the foreign key: a sale line being inserted at the same time makes the delete fail with `23503`, reported as "not deletable". The client sends no version to `DELETE`, so it never gets `stale_version`: when the guarded delete removes nothing, the rule is read again and the aggregate decides again (gone → `404`, no longer a draft or used by a sale → `409 pricing_rule_not_deletable`, changed draft → tried again at its new version, at most twice in all).
- A status change is stamped with the transaction time (`now()`), so `activated_at`/`archived_at` equal the `updated_at` and the audit `occurred_at` of that write. A patch that changes nothing writes nothing: same version, no audit row, no event. This is the one intended observable change of the object model (it used to bump the version); the rest of the HTTP API is unchanged.
- Reports refresh with `refresh materialized view concurrently`: readers keep the old content.
- Migrations take a `pg_advisory_lock` (not tested with two runners, see gaps).
- **Why a `version` in the body, not `ETag` / `If-Match`?** The version is part of the rule the client already holds (list rows, the edit form, the simulator), so a stale write is caught even when the client never kept a response header, and a Server Action form carries it as a hidden field. `If-Match` would need the BFF to keep the header of the read that fed the form. The domain compares one integer either way. ETags are used where they pay: conditional `GET` on the report reads (`304`).
- **Why does `POST /reports/exports` answer `200`, not `202`?** It runs to the end inside the request (at most 31 load jobs, idempotent per day) and answers what it did (`days`, `rows`, `exportedAt`). `202` would promise a job resource to poll that does not exist; that is the next step if exports grow ([ADR 0019](adr/0019-bigquery-export.md)).
- **Why no `/v1`?** One API, one client (the BFF), deployed together and typed from the same `openapi.json`, which CI checks for drift. A version prefix pays when independent clients must keep working through a breaking change; here such a change would add a new path or field rather than version everything.

**Time zones and DST?**
Instants are `timestamptz`, always sent with an offset (a local date-time is a `400`). Business time is `Europe/Paris`: time windows are wall-clock times compared in Paris time, and report days are Paris calendar days, so the 23-hour and 25-hour days of March and October are one day each. Tests cover both changes of time, midnight, and a Saturday window opening while it is still Friday in UTC.

**Performance and indexes?**
Measured with `EXPLAIN (ANALYZE, BUFFERS)` on the seed and on 50,000 synthetic rules ([`sql-optimisation.md`](sql-optimisation.md)). Partial indexes on active rules by product and by category; the quote reads all candidates for a 20-line basket in one `unnest … with ordinality` + lateral query (under 1 ms of execution). Indexes that did not pay off were not kept: a covering index for the reports, and a list index for a table of hundreds of rows. Reports read the materialized view for whole days and live data for the edges: 7–21 ms on the seed, against ~1 s to rebuild the view.

**Security?**

- scrypt passwords with a decoy hash for unknown e-mails, so no user enumeration.
- JWT secret of at least 32 characters, or the API refuses to start. Roles are checked by a global guard.
- Throttling on login (per IP and per account) and on report refresh. Turnstile on login, fail closed.
- Validation whitelists fields (unknown field → `400`). Bodies are capped at 128 KiB.
- helmet headers and a CORS allow-list. Client IP is read only from trusted proxies or Cloudflare ranges.
- Errors never leak internals: a `500` carries only a correlation id. pino logs never contain headers, tokens or bodies, and Sentry events are scrubbed.
- `pnpm audit --prod` runs in CI.

**What would you change for production?**

- OIDC instead of the local issuer.
- Shared throttling store.
- The load, stress and soak runs on a schedule, not only the smoke.
- Prepared statements for the quote.
- Real sales ingestion with idempotency keys.
- Alerting on the Sentry and readiness signals already in place.

**Why an object-oriented domain, and why events only in process?**
The invariants of a pricing rule (lifecycle, frozen fields of an active rule, no activation after its end, delete only drafts) used to live in free functions and in SQL `where` clauses; the use case guessed afterwards why a write touched no row. The `PricingRule` aggregate now decides, and the SQL guards only refuse a write that raced with another one. Events are published after the commit through a port whose only adapter logs them: no consumer needs a broker or an outbox yet, and the `audit_log` trigger stays the audit trail because it also records changes made outside the API ([ADR 0022](adr/0022-object-oriented-domain-model.md)).
