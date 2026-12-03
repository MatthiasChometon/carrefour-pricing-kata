# Plan — Carrefour “Pricing Node.js SQL” kata

Sources: the kata statement (`Instruction.md`, v1.1), the job description (Digital Factory Merchandise team), the invitation e-mail of 2026-12-01.
Deadline: **2026-12-04**, delivered to the GitLab repository given by the kata.

## How the requirements are merged

1. **The kata statement wins** whenever it imposes something: Node.js + Express, hand-written SQL without ORM, Clean Architecture (domain / application / infrastructure), unit and integration tests, Swagger/OpenAPI, JWT, error-handling middleware, Node 18+, PostgreSQL.
2. **Our usual engineering standards apply wherever the statement is silent**: pnpm monorepo, strict TypeScript, Vitest, `testing/` folders, k6 with UX-derived budgets, accessibility, i18n, hardened Docker, Angular commits, a written plan.
3. **The job description steers the free choices**: accessible React with a UI library, front unit/integration/E2E tests, Core Web Vitals, SQL pipelines, BigQuery/GCP.

## Decisions

### Delivery workflow

- Developed in a separate private GitHub repository “as in production”: one branch and one pull request per lot, CI green before merge, small Angular commits in English. The GitLab repository receives the final history.
- README and docs in English. The README explains the UI library choice (shadcn/ui, and why not MUI).

### Business context (kept consistent end to end)

Head-office tool “OnePrice”: a **pricing manager** sets up pricing rules applied at the checkout; a **data analyst** measures how effective they are.

- `product` (EAN, label, category, recommended selling price in cents).
- `customer_segment`: `standard`, `loyalty` (Carrefour card), `pass` (Carrefour Pass holders).
- `pricing_rule`: kind `percentage` | `fixed_amount` | `buy_x_get_y` (BOGO = buy 1 get 1), value, target product **or** category, optional segment, validity period, **time windows** (weekdays + hours: happy hour 17:00-19:00, weekend), **priority**, `stackable`, status `draft` / `active` / `archived` (transitions guarded inside the UPDATE).
- `sale` / `sale_line`: checkout receipts with base price, paid price, applied rule and discount — the raw material of the US2 reports.
- `audit_log` fed by a **trigger** (who, what, before/after as JSONB).
- Money always in **integer cents**, instants as `timestamptz`, business time zone `Europe/Paris`.

### Acceptance criteria (Given/When/Then in `docs/acceptance-criteria.md`, each one linked to its test)

- US1: create / read / list (pagination, filters) / update / archive a rule; validation (percentage in ]0, 100], fixed amount > 0, BOGO quantities ≥ 1, coherent period); 401 without token, 403 for a `data_analyst` writing; explicit 404 / 409.
- Price engine: `POST /quotes` (basket + segment + instant) → price per line, chosen rule(s), discount. **Conflict resolution**: candidates selected in SQL, then highest priority, then the best discount for the customer, then the lowest id; only `stackable` rules combine; never a negative price.
- US2: effectiveness per rule (revenue, total discount, units, average basket, usage rate, uplift against a reference period), top/flop, daily trend; `data_analyst` or `pricing_manager` role.

### Back — `back/`

- **NestJS 12 on `@nestjs/platform-express`** (Express is imposed). The framework stays at the edge: **entities and use cases are plain TypeScript, without Nest decorators**, wired with `useFactory` providers; ports are abstract classes used as injection tokens.
- Layout: **vertical slices** (`pricing-rule/`, `quote/`, `report/`, `auth/`, `health/`), each split into `domain/` (entities, value objects, use cases, ports) / `application/` (controllers, DTOs, HTTP mappers) / `infrastructure/` (`pg` repositories), plus `shared/` for cross-cutting code. Dependencies point inwards only, **enforced by ESLint `no-restricted-imports`**.
- **Hand-written SQL with `pg` (node-postgres), no ORM**, parameterised queries only.
- **Migrations**: versioned `db/migrations/NNNN_*.sql` files + a small runner (`schema_migrations` table, checksum, `pg_advisory_lock`, one transaction per file); `db/seed/*.sql` with a realistic data set (≈ 2,000 products, ≈ 200,000 sale lines generated with `generate_series`) so that `EXPLAIN ANALYZE` means something.
- **SQL optimisation explained** in `docs/sql-optimisation.md`: composite and partial indexes, `EXPLAIN (ANALYZE, BUFFERS)` before/after, `count(*) over()` pagination, stable ordering ending with `id`, keyset pagination for exports.
- **SQL bonus**: views, a daily **materialized view** refreshed `CONCURRENTLY` by a PL/pgSQL function, an audit **trigger**.
- **Auth**: `POST /auth/token` (seeded demo users, scrypt + `timingSafeEqual`), short HS256 JWT (secret ≥ 32 chars or the app refuses to start), global guard + `@Roles('pricing_manager' | 'data_analyst')`.
- **Errors**: typed domain errors → a global exception filter (the statement's “error-handling middleware”) answering **RFC 9457 problem+json**; PostgreSQL codes mapped (`23505` → 409, `23503` → 422…).
- **Security**: helmet, CORS allow-list, throttling (tight on `/auth`), `ValidationPipe({ whitelist, forbidNonWhitelisted })`, body ≤ 128 KiB, pino structured logs without token or body.
- **OpenAPI** with `@nestjs/swagger` on `/docs`, plus a committed `openapi.json` checked in CI (the front generates its types from it).
- Resilience: graceful shutdown (pool closed), `/health/live` and `/health/ready`.

### Front — `front/` (Next.js 16 App Router, React 19)

- One “OnePrice” back-office: paginated and filterable rule list, create/edit form (Server Actions + `useActionState`, zod validation mirroring the back rules exactly), archiving, basket simulator (quote), US2 dashboard (accessible charts with a data-table alternative).
- Auth: sign-in → JWT in an **httpOnly cookie** set by a Server Action, `proxy.ts` (the v16 name of middleware) redirects without a session; the browser never sees the token (BFF).
- UI: **shadcn/ui (Radix primitives) + Tailwind CSS v4**.
- API types generated from `openapi.json` (`openapi-typescript` + `openapi-fetch`).
- i18n (next-intl, en + fr, static keys), loading / error / empty / reload states with skeletons, dark mode, WCAG 2.2 checklist, responsive, `prefers-reduced-motion`.

### Tests and quality

- **Back**: Vitest unit tests on entities and use cases (price engine, conflict resolution as a table of cases), repository integration tests on a dedicated `oneprice_test` database, **HTTP e2e with Supertest** on the real wiring (`configureApp` shared with `main.ts`), security tests (401/403, 429, headers, unknown field → 400), N+1 guard and time budgets (median of 10 calls).
- **Front**: Vitest + Testing Library, MSW, **Playwright** E2E on the production build against the real API, axe-core, visual regression, Lighthouse (LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms).
- **Load with k6** (`grafana/k6` Docker image): smoke, load, spike, stress, short soak, breakpoint; p95 budgets in `devops/load/budgets.ts`: reads ≤ 300 ms, writes ≤ 400 ms.
- Test helpers in `<slice>/testing/` (builders, fixtures, harness); AAA; `.test.ts` / `.e2e.test.ts`.
- CI: GitHub Actions while developing, `.gitlab-ci.yml` for the delivered repository, both calling the same pnpm scripts.

### Bonus last (if time allows)

- [x] BigQuery export of the reports: a `ReportExporter` port + an `@google-cloud/bigquery` adapter disabled without credentials, tested with a fake _(done in L12: `POST /reports/exports` and `pnpm report:export`, a partition per day replaced by a load job, ADR 0019)_.
- Report caching (ETag + materialized view), zero-downtime migration strategy written down _(done in L6: ETags on the report routes, `rule_daily_stats_mv`, expand/contract path in ADR 0014)_.

## Lots (one at a time, fully reviewed before merge)

- [x] L1 — Monorepo foundation: pnpm, TS, ESLint (layer rules), Prettier, Vitest, Postgres compose, CI, README skeleton.
- [x] L2 — Database: SQL migrations (schema, constraints, indexes, audit trigger), runner, realistic seed, test database.
- [x] L3 — Back foundation: config validation, pg pool, problem+json filter, logs, health, Swagger, JWT auth + roles, security.
- [x] L4 — US1 rules CRUD: domain + use cases (TDD), SQL repository, controllers + DTOs, Supertest e2e.
- [x] L5 — Price engine `quotes`: SQL candidate selection, conflict resolution in the domain, time windows, segments, e2e.
- [x] L6 — US2 reports: views + materialized view + refresh function, endpoints, documented `EXPLAIN ANALYZE`.
- [x] L7 — Front foundation: Next 16 + shadcn/ui + i18n + BFF auth + OpenAPI types.
  - [x] Once the security lot merged (API checks `captchaToken`): the front's `CAPTCHA_ENABLED` flag is removed, the token is always sent.
- [x] L8 — Front screens: rules list/form/archive, simulator, dashboard, four states, a11y.
- [x] L9 — Front tests: components, Playwright E2E, visual, axe, Lighthouse.
  - [x] `e2e/` package (ADR 0020): production stack on a dedicated seeded database, Turnstile stub, hermetic network, sessions per role.
  - [x] Specs on L7: sign-in, access control and safe `next`, sign-out, roles, locale, theme, skip link, 404, security headers + CSP nonce, interaction latency.
  - [x] axe (WCAG 2.2 AA) on every visited page; visual regression (360/768/1280, light/dark) with Linux baselines from `pnpm e2e:docker`.
  - [x] Lighthouse CI budgets (LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms; desktop gates, mobile warns); CI job `e2e`; `docs/testing.md`.
  - [x] Once L8 merges: turn the `test.fixme` of `business-screens.e2e.test.ts` into specs, add their visual baselines and Lighthouse URLs.
  - [x] Front soft 404: loading boundary moved into `app/[locale]/(app)/`, so `[...rest]` answers a real 404 (`test.fail` dropped).
  - [x] After L10 merges: the e2e API runs with `RATE_LIMIT_PROFILE=load-test` (global per-IP limit lifted); that profile keeps the login limits by design, so specs still ration sign-ins.
- [x] L10 — k6 + budgets, full docker compose, final security pass.
  - [ ] Separate database roles (API read/write, analyst read-only): left open, see `docs/security.md`.
  - [ ] Faster uplift report (the bottleneck at ~80 journeys/s, `docs/performance.md`).
- [x] L11 — README, acceptance criteria linked to tests, `docs/`, debrief notes; one full run of every long test (PR #18).
- [ ] L12 — BigQuery bonus and final push to GitLab.
  - [x] BigQuery export ([ADR 0019](../adr/0019-bigquery-export.md), PR #12).
  - [ ] Final push of the history to the GitLab repository of the kata.
  - [x] `.gitlab-ci.yml` equivalent to the GitHub workflow (quality, tests, front e2e, manual `containers` on dind), optional CI/CD variables in the README.

## Lots after the plan (reviews of the finished kata)

- [x] #18 — Final heavy test campaign over the long suites.
- [x] #19 — Front feature boundaries ([ADR 0025](../adr/0025-front-feature-boundaries.md)), e2e conventions, devops cleanup.
- [x] #20 — Explicit object-oriented domain model for `pricing-rule` and `quote` ([ADR 0022](../adr/0022-object-oriented-domain-model.md), [ADR 0023](../adr/0023-published-read-models.md)).
- [x] #21 — Slices own their config, constraint problems, test tables and vocabulary ([ADR 0024](../adr/0024-back-architecture-fixes.md)).
- [x] #22 — `report` reads the views other slices publish ([ADR 0026](../adr/0026-report-reads-published-views.md), migration 0014).
- [ ] Docs and global coherence: README rewrite, docs checked against the code, manual-test remarks closed, `report_rule_usage` (migration 0015).
