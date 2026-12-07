# Testing

How OnePrice is tested, from the fastest checks to the slowest, and how to run each level.

## The pyramid

| Level                    | Tool                                    | Where                                         | Runs against                                       |
| ------------------------ | --------------------------------------- | --------------------------------------------- | -------------------------------------------------- |
| Back unit                | Vitest                                  | `back/**/*.test.ts`                           | Domain and use cases, in memory                    |
| Back integration         | Vitest                                  | `back/**/*.int.test.ts`                       | SQL repositories on the `oneprice_test` database   |
| Back HTTP end-to-end     | Vitest + Supertest                      | `back/**/*.e2e.test.ts`                       | The real Nest wiring (`configureApp`) and database |
| Front unit and component | Vitest + Testing Library                | `front/**/*.test.ts(x)`                       | Components, Server Actions, proxy rules            |
| Browser end-to-end       | Playwright                              | `e2e/specs/*.e2e.test.ts`                     | Production front + built API + seeded database     |
| Accessibility            | axe-core in Playwright                  | every spec's last page + `accessibility`      | WCAG 2.0 / 2.1 / 2.2, levels A and AA              |
| Visual regression        | Playwright screenshots                  | `e2e/specs/non-functional/visual.e2e.test.ts` | Linux baselines in the pinned Playwright image     |
| Web performance          | Lighthouse CI + Playwright Event Timing | `e2e/lighthouse/`, `interaction-latency`      | Production build                                   |
| Load                     | k6                                      | `devops/load/`                                | The API, with p95 budgets                          |

Most of the confidence comes from the back's use-case and HTTP tests (business rules, SQL, security). The browser suite checks what only a browser sees: navigation, sessions, headers, accessibility, rendering and speed. The package layout is explained in [ADR 0020](adr/0020-end-to-end-package.md).

## Back and front unit tests

```bash
pnpm test                                       # back + front unit and component tests: no database, no Docker
pnpm db:up                                      # PostgreSQL on 127.0.0.1:5440, for the next one only
pnpm --filter @oneprice/back test:integration   # *.int.test.ts + *.e2e.test.ts on oneprice_test
```

`test:integration` drops and recreates its own database on every run (`TEST_DATABASE_NAME`,
`oneprice_test` by default), never the development one.

**Wall-clock budgets.** Two HTTP tests time the hottest reads on the seeded database: a 20-line
quote under 100 ms and a week or a month of effectiveness under 200 ms, each the **median of 10
warm calls**, so one slow call (a GC pause, a busy runner) does not fail the run while a real
regression does. They guard the immediate-answer UX limits, not the user-facing p95: that one is held by the
k6 thresholds ([`performance.md`](performance.md)). A slow machine can raise them with
`QUOTE_BUDGET_MS` and `REPORT_BUDGET_MS`; CI keeps the defaults.

## Browser end-to-end (`e2e/`)

The suite starts its own stack: the API (`back/dist`) on port 4080 and `next start` on 3080, on a dedicated database created, migrated and seeded on every run (`oneprice_e2e` by default, never the dev database).

```bash
pnpm db:up
pnpm --filter @oneprice/e2e exec playwright install chromium   # first time only
pnpm e2e:build      # builds the API and the production front (with the e2e-only Turnstile site key)
pnpm e2e            # behaviour + accessibility specs, Chromium
```

Settings, all optional: `E2E_DATABASE_URL` (its database name must contain a `test` or `e2e` segment: the seed wipes it), `E2E_API_PORT`, `E2E_FRONT_PORT`, `E2E_JWT_SECRET`. Outside CI an already running server on those ports is reused, so stop it after rebuilding.

The front runs as in production (`NODE_ENV=production`, Secure cookie). The API runs with `NODE_ENV=test` and `TURNSTILE_ENABLED=false`, so it accepts the token of the Turnstile stub; see [ADR 0020](adr/0020-end-to-end-package.md).

What the specs rely on:

- **Sessions**: the `setup` project signs the pricing manager and the data analyst in once through the real form; specs reuse the cookies saved in `e2e/.auth/`.
- **Login rate limits** (ADR 0011): 5 attempts per minute per account and 20 per client IP. Every browser signs in from 127.0.0.1, so the 20 are shared by the whole run: specs sign in sparingly and each failed-login visual spec uses its own e-mail. The e2e API runs with `RATE_LIMIT_PROFILE=load-test` (allowed only with `NODE_ENV=test`), which lifts the global limit of 100 requests per minute per IP and route; it leaves the login limits in force by design, so this constraint stays.
- **Hermetic network**: every request leaving the stack is aborted; Cloudflare Turnstile is replaced by a local stub that solves at once.
- **Accessible locators only**: `getByRole`, `getByLabel`, `getByText` (lint rule `playwright/no-raw-locators`), web-first assertions, no fixed waits.
- **axe on every page**: an automatic fixture scans the page each passing test ends on (WCAG 2.2 AA tags); `accessibility.e2e.test.ts` walks every page in light and dark.
- **Business screens**, one spec per screen and per role, on the seeded data:
  - `rules.e2e.test.ts`: a pricing manager filters, sorts and pages the list (all kept in the URL), opens an active rule with the actions its status allows, then creates a draft (after a refused empty form), edits it and deletes it; a data analyst reads without any write control and is sent back from the write screens.
  - `simulator.e2e.test.ts`: prices a two-coffee basket for a loyalty card holder at a seeded instant and checks the totals and the rule that won.
  - `reports.e2e.test.ts`: a data analyst reads November's effectiveness, filters by segment and focuses a rule's trend (chart and its data table); a pricing manager also sees the refresh button.
- **Seed calendar**: the seed is loaded as of a pinned day (`stack/database/seed-calendar.constants.ts`), so the specs and screenshots name seeded periods and instants as written.

Reports: `e2e/playwright-report/` (open with `pnpm --filter @oneprice/e2e exec playwright show-report`), traces of failed tests in `e2e/test-results/`.

## Visual regression

Screenshots are compared at 360, 768 and 1280 px wide, in light and dark, with reduced motion, a frozen browser clock, hidden caret and the values that change between runs masked (the session end time, the whole row saying when the daily statistics were refreshed, since its width changes with the time, and the fixed-width dates of a rule's history, written when the seed ran). The pages: sign-in (with and without an error), home, the rules list (active rules), a rule, the simulator with a priced basket, the November reports and the 404 page. Fonts render differently on each system, so **baselines exist for Linux only** and are produced in the same image CI runs in (`mcr.microsoft.com/playwright:v1.65.1-noble`). On Windows and macOS the visual specs are skipped.

```bash
pnpm e2e:docker                       # whole suite in the Linux image (needs Docker)
pnpm e2e:docker --update-snapshots    # rewrite the baselines, then review and commit them
```

The container reaches the dev Postgres through `host.docker.internal:5440`. To run beside another checkout, give each its own database and volumes: `E2E_DATABASE_URL=postgres://oneprice:oneprice@host.docker.internal:5440/oneprice_e2e_mine E2E_DOCKER_VOLUME_PREFIX=oneprice-mine-e2e pnpm e2e:docker`. It copies the checkout into its own file system (no `node_modules`, builds or `.git`), installs and builds there, and copies back only the baselines and the HTML report: your local `back/dist`, `front/.next` and `node_modules` are never touched. Baselines live in `e2e/specs/__screenshots__/`. On Linux, `pnpm e2e:visual` and `pnpm e2e:update-snapshots` run the same without Docker.

## Web performance budgets

| Metric                          | Budget   | Checked by                                                     |
| ------------------------------- | -------- | -------------------------------------------------------------- |
| Largest Contentful Paint        | ≤ 2.5 s  | Lighthouse, median of 3 runs per page                          |
| Cumulative Layout Shift         | ≤ 0.1    | Lighthouse                                                     |
| Interaction to Next Paint       | ≤ 200 ms | `interaction-latency.e2e.test.ts` (Event Timing on real input) |
| Total Blocking Time (INP proxy) | ≤ 200 ms | Lighthouse                                                     |
| Accessibility score             | ≥ 0.95   | Lighthouse                                                     |

```bash
pnpm e2e:build
pnpm lighthouse     # sign-in as a visitor; home, rules, a rule, simulator and reports with the session `pnpm e2e` saved; reports in e2e/lighthouse-reports/<form factor>/
```

Lighthouse reuses the pricing manager's session that the Playwright `setup` project saved (`e2e/.auth/`); run alone, or with less than 30 minutes left on the saved session, it runs that project first. The e2e API issues one-hour tokens (`JWT_TTL=3600`) so the session outlives a full Playwright run. A signed-in audit that ends on another page than requested (a refused session redirects to the sign-in page) fails the run before the budgets are asserted.

Lighthouse uses Playwright's Chromium and runs every page twice: the **desktop preset gates** the budgets (errors), the default **mobile emulation** (slow 4G, 4× CPU slowdown) reports the same budgets as **warnings**, since on a shared runner the CPU slowdown multiplies the machine's own noise. Each form factor collects the visitor and signed-in pages (`--additive`), then asserts once over all of them.

Measured on 2026-12-02 (production build, median of 3 runs, same machine as `docs/performance.md`):

| Page             | Desktop LCP | Desktop TBT | Mobile LCP | Mobile TBT | CLS     | Accessibility |
| ---------------- | ----------- | ----------- | ---------- | ---------- | ------- | ------------- |
| sign-in          | 222 ms      | 42 ms       | 809 ms     | 796 ms     | 0       | 1.00          |
| home (en / fr)   | 220 / 261   | 70 / 26     | 818 / 955  | 1101 / 818 | 0       | 1.00          |
| rules list       | 854 ms      | 91 ms       | 3721 ms    | 812 ms     | 0       | 1.00          |
| a rule           | 856 ms      | 92 ms       | 4013 ms    | 771 ms     | 0       | 1.00          |
| simulator        | 862 ms      | 60 ms       | 3815 ms    | 921 ms     | 0       | 1.00          |
| November reports | 914 ms      | 152 ms      | 4106 ms    | 1128 ms    | ≤ 0.004 | 1.00          |

Desktop holds every budget. The mobile warnings are TBT on every page and LCP on the four business pages, which wait for their API data before their largest element paints; under the 4× CPU slowdown this is the next front-end optimisation to look at.

## Continuous integration

`.github/workflows/ci.yml` runs two jobs on every pull request:

- `quality`: format, lint, typecheck (all packages, `e2e` included), unit tests, back HTTP end-to-end, build, OpenAPI drift, bundle secret check, audit.
- `e2e`: in the pinned Playwright container with a Postgres service, `pnpm e2e:build`, `pnpm e2e`, the visual specs, then `pnpm lighthouse`; `front/.next/cache` is cached between runs. Reports are uploaded as the `e2e-reports` artifact.

`.gitlab-ci.yml` runs the same checks on GitLab, split into one job per check; see the README
section "GitLab CI". Two differences with the GitHub runner are handled there: pnpm's store
lives inside the project directory so that GitLab's cache can pick it up, hence `.pnpm-store`
in `.prettierignore` and `.gitignore`; and GitLab cannot pass `--ipc=host`, so Chromium runs
with `--disable-dev-shm-usage` in CI (Playwright and Lighthouse alike) instead of filling the
container's 64 MB `/dev/shm`.
