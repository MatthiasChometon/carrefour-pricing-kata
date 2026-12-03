# OnePrice — pricing rules kata

Pricing rules management (percentage, fixed amount, buy-one-get-one) and SQL effectiveness
reporting, built for the _Carrefour BackEnd JavaScript SQL Kata_.

> Work in progress — the full documentation (installation, approach, architecture, trade-offs)
> lands with the features. The plan lives in [`docs/plans/kata-pricing.md`](docs/plans/kata-pricing.md).

## Requirements

- Node.js 22.12+ (24 recommended, see `.nvmrc`) and pnpm 11 (`corepack enable`)
- Docker (PostgreSQL 17)

## Quick start

The whole app (database with demo data, API, web) in one command, with Docker only: no `.env`, no
Cloudflare account.

```sh
pnpm demo:up     # stop with: pnpm demo:down
# without pnpm:
docker compose -f docker-compose.yml -f devops/compose.non-prod.yml -f docker-compose.demo.yml --profile seed up -d --build --wait
```

Then open <http://localhost:3000> and sign in with a [demo user](#demo-users). The API answers on
<http://localhost:4010>, with Swagger UI on <http://localhost:4010/docs> (get a bearer token from
`POST /auth/token`, then **Authorize**). The demo overlay
([`docker-compose.demo.yml`](docker-compose.demo.yml)) runs the API with `NODE_ENV=test` and
`TURNSTILE_ENABLED=false` (from [`devops/compose.non-prod.yml`](devops/compose.non-prod.yml), shared
with the load tests), and builds the web image with Cloudflare's always-pass test site key and
`NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS=true`, the only switch that lets a production build accept a
test key. It turns Swagger UI on (`SWAGGER_ENABLED=true`) and also uses a public demo signing key. Never deploy it: the production-like stack is
[Full stack in containers](#full-stack-in-containers), with real Turnstile keys.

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
pnpm --filter @oneprice/back dev
```

The API validates its environment at startup and refuses to start with a clear message when a
variable is missing or invalid (for instance a `JWT_SECRET` shorter than 32 characters). Swagger UI
is served on `/docs` (off in production unless `SWAGGER_ENABLED=true`), readiness on `/health/ready`.

The entry points besides `back/main.ts` (`back/generate-openapi.ts`, the `back/report/cli/` export command) are
compiled into `dist` with the app: they boot the real Nest modules, whose decorators need the metadata only `tsc` emits (Node's type stripping has no decorators).

## Front-end

`front/` is a Next.js 16 back-office (React 19, Tailwind v4, shadcn/ui, next-intl in English and
French). It is also the **BFF**: the browser never sees the API token.

```sh
cp front/.env.example front/.env.local  # then copy JWT_SECRET from back/.env
pnpm --filter @oneprice/front dev       # http://localhost:3000, API expected on :4010
```

- **Sign-in**: a Server Action posts to `POST /auth/token` and keeps the JWT in an httpOnly,
  `SameSite=Lax` cookie (`Secure` in production). `proxy.ts` verifies the token (HS256, the API's
  secret), sends anonymous visitors to `/{locale}/sign-in`, sets a nonce-based CSP and the locale;
  an API `401` clears the session. `?next=` only ever returns to a localised page of the site.
- **Client IP**: `proxy.ts` keeps only the X-Forwarded-For entry written by the
  `TRUSTED_PROXY_HOPS` proxies in front of Next.js (none by default: the socket address), and the
  BFF forwards it. Set `TRUST_PROXY=1` on the API so that address drives its rate limits.
- **Types**: `pnpm api:generate` regenerates `front/shared/api/schema.ts` from `back/openapi.json`;
  CI fails when the committed file is stale.

| Variable                         | Side   | Default                       | Purpose                                                 |
| -------------------------------- | ------ | ----------------------------- | ------------------------------------------------------- |
| `JWT_SECRET`                     | server | required                      | The API's signing secret, to verify the session token   |
| `API_BASE_URL`                   | server | `http://localhost:4010`       | Pricing API, server only; required in production        |
| `TRUSTED_PROXY_HOPS`             | server | `0`                           | Reverse proxies whose X-Forwarded-For entry is trusted  |
| `SENTRY_DSN`                     | server | unset (Sentry off)            | Server-side error reporting                             |
| `SENTRY_ENVIRONMENT`             | server | `NODE_ENV`                    | Sentry environment name                                 |
| `SENTRY_AUTH_TOKEN`              | build  | unset (no upload)             | Uploads source maps, then deletes them from the output  |
| `SENTRY_ORG`, `SENTRY_PROJECT`   | build  | unset                         | Target of the source-map upload                         |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | Cloudflare's always-pass test | Turnstile widget; a test key is refused in production   |
| `NEXT_PUBLIC_SENTRY_DSN`         | public | unset (Sentry off)            | Browser error reporting, no replay and no personal data |

The BFF always forwards the Turnstile token as `captchaToken`, which the API verifies (see
[ADR 0015](docs/adr/0015-sentry-turnstile-cloudflare.md)). In production the server refuses to start
unless `API_BASE_URL` is set and the site key is a real one.

### Screens

Both roles reach every screen; only a pricing manager sees what writes (new rule, edit, status
changes, statistics refresh), and the Server Action and the API check the role again.

| Screen          | Route                            | What it does                                                                                                                                                                  |
| --------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rules           | `/rules`                         | Filters (status, kind, segment), server-side sort and pages, all in the URL                                                                                                   |
| Rule            | `/rules/{id}`                    | Discount, target, validity and time windows; activate, archive or delete behind a confirm dialog                                                                              |
| New / edit rule | `/rules/new`, `/rules/{id}/edit` | Server Action + `useActionState`, zod schema mirroring the API, its `422` field errors placed on the fields, `version` for optimistic concurrency (`409` shown with a reload) |
| Simulator       | `/simulator`                     | Prices a basket at a Paris instant (`POST /quotes`) and explains which rule won each line                                                                                     |
| Reports (US2)   | `/reports`                       | Period (last 30 days by default), filters, top/flop, effectiveness table, daily trend + data table, uplift, freshness                                                         |

- **Money** is typed in euros and sent in integer cents; **times** are typed and shown in
  Europe/Paris, and sent as UTC instants.
- **Every block** has a skeleton of its final size, an empty state, an error with its correlation id
  and a retry, and toasts after a mutation. Texts come from `front/messages/{en,fr}.json` with static
  keys only, so a missing key fails `tsc`.
- **Accessibility**: skip link, labelled landmarks, `aria-current` in the nav, `aria-sort` on sorted
  columns, `aria-live` counts and errors, focus moved to the first wrong field, charts with a data
  table and series told apart without colour, `prefers-reduced-motion` honoured, usable at 360 px.
- Why Recharts and URL state: [ADR 0017](docs/adr/0017-dashboard-charts-and-url-state.md).

## Tests

```sh
pnpm test                                # unit tests, no database
pnpm --filter @oneprice/back test:integration    # integration + HTTP e2e, needs pnpm db:up
```

The e2e global setup **drops and recreates** the test database (`oneprice_test`) before every run,
and the migration tests use scratch databases named after it (`<name>_runner`, `<name>_backfill`, `<name>_activity`). Set `TEST_DATABASE_NAME`
(lower-case identifier with a `test` segment) to run two suites side by side on the same server without clashing, e.g.
`TEST_DATABASE_NAME=oneprice_test_mine pnpm --filter @oneprice/back test:integration`.

## Price engine

`POST /quotes` is a **back-office simulator**: a pricing manager or a data analyst posts a basket
(`lines` of `productId` + `quantity`, an optional `segmentCode` and instant `at`) and gets, per line,
the base total, the discount, the final total and the rules applied. It stores nothing; no till calls it.

- **Candidates in one SQL query**, whatever the basket size: active rules on the product or on its
  category, for no segment or for the requested one, in their validity period (`valid_from`
  inclusive, `valid_until` exclusive) and in one of their **time windows**, read in Europe/Paris
  wall-clock time across DST changes.
- **Ranking and stacking** compare whole outcomes: each non-stackable rule alone, or the chain of
  the stackable ones, each on what the previous ones left. The highest leader priority wins (the
  manager's override), then the largest total discount, then the lowest id. A line never goes
  below zero.
- **Rounding**: integer cents end to end, percentages in basis points computed with `BigInt` and
  rounded half up to the cent.
- **Errors**: `422 unknown_segment` (checked first), then `422 unknown_products` with a
  `productIds` member, both as RFC 9457 problem+json.

The policy, its worked examples and the alternatives are in
[ADR 0013](docs/adr/0013-quote-rounding-and-stacking.md).

## Rule effectiveness reports (US2)

Read-only routes for a `data_analyst` or a `pricing_manager`, computed in SQL (migration
[`0009`](back/db/migrations/0009_rule_effectiveness_reports.sql)). Money is in integer cents, rates
are decimals rounded to 4 places (`0.1234` = 12.34 %), periods are half-open `[from, to)`, 30 days
back from now by default and 366 days at most.

| Route                                                                                | What it answers                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /reports/rules/effectiveness?from&to&segmentCode&kind&sort&order&page&pageSize` | Per rule valid over the period: lines, units, revenue after discounts, discount, sales, average basket, usage rate (sales using it / eligible sales). Sort on `revenue`, `discount`, `units` or `usage`.                                                                                                                                                                      |
| `GET /reports/rules/top?metric&limit&from&to`                                        | The `limit` (1–50, default 5) best and worst rules on a metric.                                                                                                                                                                                                                                                                                                               |
| `GET /reports/rules/:id/daily?from&to`                                               | Daily trend by Europe/Paris day (`YYYY-MM-DD`, zeros included), from a materialized view, with `refreshedAt`.                                                                                                                                                                                                                                                                 |
| `GET /reports/rules/:id/uplift?from&to&referenceFrom&referenceTo`                    | Revenue of the products the rule targets against a reference period of the same length (the one just before by default). A correlation, not a causal effect.                                                                                                                                                                                                                  |
| `POST /reports/refresh`                                                              | Refreshes the materialized view concurrently (`pricing_manager`, `204`, 2 per minute per user). `pnpm db:seed` refreshes it too.                                                                                                                                                                                                                                              |
| `POST /reports/exports`                                                              | Bonus: exports the closed days of the daily statistics to BigQuery, one partition per day replaced whole (`pricing_manager`, 2 per minute per user, `503` until configured). Also `pnpm --filter @oneprice/back report:export --from --to` (builds then runs; `report:export:run` runs the built `dist/`, for a scheduler); see [ADR 0019](docs/adr/0019-bigquery-export.md). |

- **A stacked line credits each of its rules** with its own discount: one row per applied rule
  ([ADR 0014](docs/adr/0014-one-row-per-applied-rule.md)).
- **Caching**: every report answers `Cache-Control: private, no-cache` and `Vary: Authorization`,
  with a weak ETag (`304` when nothing changed): of the body for the live reports, derived from
  `refreshedAt` and the query for the daily trend.
- **Eligibility**: a receipt is eligible to a rule when it was made while the rule was really in
  force (`[max(valid_from, activated_at), min(valid_until, archived_at))`), to its segment, and
  inside one of its Europe/Paris time windows; rules never in force in the period, drafts
  included, are not reported. An
  unknown `segmentCode` answers `422 unknown_segment`, like `POST /quotes`.
- **Vocabulary**: the reports publish their own rule kinds and statuses (`active`, `archived`),
  checked against the pricing-rule slice by a contract test
  ([ADR 0024](docs/adr/0024-back-architecture-fixes.md)).
- **Performance**: the effectiveness report sums a materialized view per Paris day, rule and
  segment over the whole days of the period and computes only the partial days and the days since
  the last refresh live: about 10 ms in SQL on the seed (300,000 lines) for a week, a month or six
  months; an e2e test keeps the HTTP median of a week and of a month under 200 ms. A back-dated
  import needs `POST /reports/refresh`. Plans, the index that was tried and not kept, and the cost
  of the refresh are in [`docs/sql-optimisation.md`](docs/sql-optimisation.md).

**Bonus features delivered so far:** conflict resolution between rules (priority, stackable
rules), happy-hour time windows, customer segments, an audit trigger on rules and their time
windows, SQL functions, a view and a concurrently refreshed materialized view for the reports,
report ETags, problem+json errors, a committed `openapi.json` checked in CI, and an idempotent
BigQuery export of the daily rule statistics (optional, off without settings).

## Edge and observability settings

Set in `back/.env` ([ADR 0015](docs/adr/0015-sentry-turnstile-cloudflare.md)); `back/.env.example` documents every variable.

| Variable                                | Default                              | Purpose                                                                                                         |
| --------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `TRUST_PROXY`                           | `0`                                  | Legacy proxy hop count, only without ranges (refused with `TRUSTED_PROXY_RANGES` or `TRUST_CF_CONNECTING_IP`)   |
| `TRUSTED_PROXY_RANGES`                  | empty                                | Comma separated CIDRs of the BFF's egress addresses, whose `X-Forwarded-For` is believed hop by hop             |
| `TRUST_CF_CONNECTING_IP`                | `false`                              | Trust Cloudflare's IP ranges as proxies and take the visitor IP from `CF-Connecting-IP` (needs `TRUST_PROXY=0`) |
| `CLOUDFLARE_IP_RANGES`                  | committed copy of cloudflare.com/ips | Comma separated CIDRs replacing Cloudflare's published ranges                                                   |
| `TURNSTILE_ENABLED`                     | `true`                               | Require a Turnstile `captchaToken` on `POST /auth/token`                                                        |
| `TURNSTILE_SECRET_KEY`                  | Cloudflare's test secret             | Turnstile secret; the example value always passes, production refuses it and `TURNSTILE_ENABLED=false`          |
| `TURNSTILE_EXPECTED_HOSTNAMES`          | empty (no check)                     | Comma separated hosts the widget may be solved on; the widget's action must be `login`                          |
| `SENTRY_DSN`                            | empty (off)                          | Report unexpected `5xx` to Sentry; only loaded by `pnpm start` (`node --import`)                                |
| `SENTRY_ENVIRONMENT` / `SENTRY_RELEASE` | `NODE_ENV` / unset                   | Tags of the Sentry events                                                                                       |
| `SENTRY_TRACES_SAMPLE_RATE`             | `0.1`                                | Share of requests traced, 0 to 1                                                                                |

## Full stack in containers

The production-like stack: same images and checks as a deployment, real Turnstile keys required.
Without a Cloudflare account, use the [demo overlay](#quick-start) instead.

`docker-compose.yml` runs PostgreSQL, a one-shot migration, an optional demo seed, the API and the
web app ([ADR 0018](docs/adr/0018-container-images-and-load-test-profile.md)). Every port is
bound to `127.0.0.1`; the database sits on an internal network that only the API joins.

```sh
cp .env.example .env   # then fill JWT_SECRET and a real Turnstile key pair (see below)
pnpm stack:seed        # first run: build, migrate, load the demo data, start api + web
pnpm stack:up          # later runs: build, migrate, start (the seed wipes business data)
pnpm stack:down        # stop; `docker compose down -v` also drops the database volume
```

The API answers on <http://127.0.0.1:4010>, the web app on <http://127.0.0.1:3000>. Both images
run in production mode, which refuses Cloudflare's Turnstile test keys and `TURNSTILE_ENABLED=false`:
`.env` needs a real widget, its site key in `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and its secret key in
`TURNSTILE_SECRET_KEY` (with `localhost` among the widget's domains). The load-test overlay needs
neither: it runs the API with `NODE_ENV=test` and `TURNSTILE_ENABLED=false`, and k6 sends a
placeholder `captchaToken` (`CAPTCHA_TOKEN`, default `k6-load-test`).
`pnpm db:up` still starts the database alone on port 5440 for local development. To run a second
stack beside it, give it its own project name and ports, for instance
`COMPOSE_PROJECT_NAME=oneprice-ci POSTGRES_PORT=5450 API_PORT=4050 WEB_PORT=3050 pnpm stack:seed`.
The image tags (`oneprice-api:local`, `oneprice-web:local`) are fixed and shared by every project
on the host: the second stack rebuilds and reuses the same tags.

The development database container is hardened like the stack one (`no-new-privileges`, CPU and
memory limits) and restarts with Docker (`restart: unless-stopped`). The first `pnpm db:up`
after this change recreates the existing container once to apply those settings: it keeps the same
named volume, so no data is lost.

## Load tests

k6 scenarios live in [`devops/load/`](devops/load/) and run from the pinned `grafana/k6` image on
the compose network. Budgets, method and the latest results:
[`docs/performance.md`](docs/performance.md).

```sh
pnpm load:up      # full stack + seed, API in the load-test rate-limit profile
pnpm load:smoke   # 1 user, every flow once (also run in CI)
pnpm load:load    # 20 journeys/s for 3 min
pnpm load:spike   # 10 → 60 → 10 journeys/s
pnpm load:stress  # steps of 20, 50, 80 journeys/s
pnpm load:soak    # 15 journeys/s for 15 min
pnpm load:breakpoint  # ramps until a budget breaks, then aborts (exit 99 expected)
pnpm load:down
```

A failed budget fails the run (non-zero exit code). `TIME_SCALE=4 pnpm load:soak` divides every
duration by four; `RATE_SCALE` multiplies the arrival rates. Summaries land in
`devops/load/results/` (git-ignored). On Linux the k6 container runs as uid 12345: create that
directory writable first (`mkdir -p devops/load/results && chmod 777 devops/load/results`, as CI
does), or the summary export fails.

Long runs stay signed in: each virtual user renews its token about 10 minutes after it was issued
(spread over 3 minutes, a 429 keeps the old token), and the overlay sets `JWT_TTL=3600`.

## GitLab CI

`.gitlab-ci.yml` runs the checks of `.github/workflows/ci.yml` on merge requests and the default
branch, with the same pnpm scripts: `format`, `lint`, `typecheck`, `audit` (stage `quality`);
`unit`, `back-e2e` (PostgreSQL 17 service), `build` with the OpenAPI, API types and bundle checks
(stage `test`); `front-e2e` in the pinned Playwright image (stage `e2e`, reports kept 7 days);
`containers`, the compose stack and the k6 smoke on `docker:dind` (stage `containers`). That last
job is **manual**: it needs a privileged runner. Vitest results show in the merge request as JUnit.

No variable is required: the pipeline uses throwaway test values only. These optional CI/CD
variables (Settings > CI/CD > Variables, masked, protected for the default branch) are read when
set; production checks stay on whatever is set (no test key is accepted by the images):

| Variable                                            | Job          | Purpose                                                                  |
| --------------------------------------------------- | ------------ | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`                    | `containers` | A real Turnstile site key instead of the public placeholder              |
| `NEXT_PUBLIC_SENTRY_DSN`                            | `build`      | Web browser Sentry DSN, baked into the client bundle                     |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | `build`      | Upload the front source maps to Sentry; without them nothing is uploaded |

`TURNSTILE_SECRET_KEY`, `SENTRY_DSN`, `API_SENTRY_DSN` and the `BIGQUERY_*` settings are runtime
settings of a deployment, never needed by the pipeline: the tests use fakes and the load overlay
runs the API with Turnstile off.

## Demo users

> **Demo only.** These accounts and passwords are public and exist only in the seed, for local
> evaluation. Never seed them in a real environment.

| Role              | E-mail                     | Password                |
| ----------------- | -------------------------- | ----------------------- |
| `pricing_manager` | `manager@oneprice.example` | `demo-manager-password` |
| `data_analyst`    | `analyst@oneprice.example` | `demo-analyst-password` |

Get a token with `POST /auth/token` (`{ "email", "password", "captchaToken" }`; with the Turnstile
test secret of `back/.env.example` any non-empty `captchaToken` passes), then send
`Authorization: Bearer <accessToken>`. Another hash for the seed: `pnpm --filter @oneprice/back auth:hash-password <password>`.
