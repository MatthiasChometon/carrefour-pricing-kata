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
| Load                     | k6 (lot L10)                            | `devops/load/`                                | The API, with p95 budgets                          |

Most of the confidence comes from the back's use-case and HTTP tests (business rules, SQL, security). The browser suite checks what only a browser sees: navigation, sessions, headers, accessibility, rendering and speed. The package layout is explained in [ADR 0020](adr/0020-end-to-end-package.md).

## Back and front unit tests

```bash
pnpm db:up                           # dev Postgres on 127.0.0.1:5440
pnpm test                            # back + front Vitest
pnpm --filter @oneprice/back test:e2e
```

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
- **Pending screens**: `business-screens.e2e.test.ts` lists, as `test.fixme`, the steps for the rules, simulator and reports screens (lot L8).

Reports: `e2e/playwright-report/` (open with `pnpm --filter @oneprice/e2e exec playwright show-report`), traces of failed tests in `e2e/test-results/`.

## Visual regression

Screenshots are compared at 360, 768 and 1280 px wide, in light and dark, with reduced motion, a frozen browser clock, hidden caret and the session end time masked. Fonts render differently on each system, so **baselines exist for Linux only** and are produced in the same image CI runs in (`mcr.microsoft.com/playwright:v1.65.1-noble`). On Windows and macOS the visual specs are skipped.

```bash
pnpm e2e:docker                       # whole suite in the Linux image (needs Docker)
pnpm e2e:docker --update-snapshots    # rewrite the baselines, then review and commit them
```

The container reaches the dev Postgres through `host.docker.internal:5440`. It copies the checkout into its own file system (no `node_modules`, builds or `.git`), installs and builds there, and copies back only the baselines and the HTML report: your local `back/dist`, `front/.next` and `node_modules` are never touched. Baselines live in `e2e/specs/__screenshots__/`. On Linux, `pnpm e2e:visual` and `pnpm e2e:update-snapshots` run the same without Docker.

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
pnpm lighthouse     # sign-in as a visitor, home pages signed in; reports in e2e/lighthouse-reports/<form factor>/
```

Lighthouse uses Playwright's Chromium and runs every page twice: the **desktop preset gates** the budgets (errors), the default **mobile emulation** (slow 4G, 4× CPU slowdown) reports the same budgets as **warnings**, since on a shared runner the CPU slowdown multiplies the machine's own noise. Each form factor collects the visitor and signed-in pages (`--additive`), then asserts once over all of them.

## Continuous integration

`.github/workflows/ci.yml` runs two jobs on every pull request:

- `quality`: format, lint, typecheck (all packages, `e2e` included), unit tests, back HTTP end-to-end, build, OpenAPI drift, bundle secret check, audit.
- `e2e`: in the pinned Playwright container with a Postgres service, `pnpm e2e:build`, `pnpm e2e`, the visual specs, then `pnpm lighthouse`; `front/.next/cache` is cached between runs. Reports are uploaded as the `e2e-reports` artifact.

`.gitlab-ci.yml` runs the same checks on GitLab, split into one job per check; see the README section "GitLab CI".
