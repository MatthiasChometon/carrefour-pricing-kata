# 0020 — A dedicated `e2e` package drives the production stack

- Status: Accepted
- Date: 2026-12-02

## Context

Lot L9 adds browser tests: Playwright behaviour specs, axe-core scans, visual regression and Lighthouse budgets. They must run against what ships: `next build && next start` for the front, the built API, a real Postgres database migrated and seeded for the run.

Three constraints shaped the set-up:

- **Neither app owns the scenario.** A sign-in spec needs the API, its database and the front; putting it in `front/` would make the front package start and seed the back. The front's Vitest also collects every `*.test.ts` under `front/`.
- **Sign-in always carries a Turnstile token.** The BFF sends `captchaToken` on every login, the production front refuses Cloudflare's test site keys at build time and again at start-up, and the production API refuses `TURNSTILE_ENABLED=false`. A real Turnstile challenge cannot be solved by a robot, and a test must not depend on a third party.
- **Screenshots depend on the system.** Fonts, hinting and anti-aliasing differ between Windows, macOS and Linux: baselines rendered on one never match another.

## Decision

- **A workspace package `e2e/` (`@oneprice/e2e`)** holds the Playwright config, the stack orchestration (`stack/`), the helpers (`testing/`: page objects, fixtures, axe, Turnstile stub, visual settings), the specs and the Lighthouse runner. It depends on neither app's code: it starts their builds as processes and talks HTTP, like a user.
- **The stack**: `globalSetup` creates the dedicated database if needed (`E2E_DATABASE_URL`, default `oneprice_e2e`, never the dev database), then migrates and seeds it with the back's own scripts. Playwright's `webServer` starts `node back/dist/main.js` with `NODE_ENV=test` and `TURNSTILE_ENABLED=false` (the only relaxation of the stack: production refuses that flag, so the API accepts any captcha token), and `next start` on the production build with `NODE_ENV=production`, exactly as deployed. The seed wipes business tables, so the database name must contain a `test` or `e2e` segment. The same server list feeds the Lighthouse runner.
- **Captcha**: the front is built and started with a non-test site key that only exists for these tests, so the production rules hold unchanged. In the browser, Cloudflare's `api.js` is replaced by a local stub with the same global API (`turnstile.render`, `reset`, `remove`...) that solves at once with a fixed token; the BFF forwards it and the hermetic API accepts it. Every other request leaving the stack is aborted, so a run is hermetic.
- **Sessions**: a `setup` project signs each role in once through the real form and saves its cookies (`e2e/.auth/<role>.json`); specs start from them. That also keeps the run under the API's login rate limits (ADR 0011).
- **Visual baselines are Linux-only**, rendered in the pinned image `mcr.microsoft.com/playwright:v<same version as @playwright/test>-noble`, locally through `pnpm e2e:docker` and in CI by running the job in that container. Elsewhere the visual specs are skipped with a message pointing to the Docker command.
- **INP** has no lab equivalent in Lighthouse (no user input): Lighthouse asserts LCP, CLS and Total Blocking Time (INP's lab proxy), and a Playwright spec measures real interactions with the Event Timing API against the 200 ms budget.
- **Lighthouse gates on the desktop preset** and runs the default mobile emulation (slow 4G, 4x CPU slowdown) as warnings: on a shared runner the slowdown multiplies the runner's own noise, which made mobile TBT swing by hundreds of milliseconds between runs.

## Consequences

- One `pnpm e2e` runs the whole browser suite from the repository root; the apps keep their own fast unit tests.
- The front under test is the production one, bundle and server: the session cookie is `Secure` (Chromium keeps it over `http://127.0.0.1`, a secure context, and a spec asserts it), and HSTS, CSP and the other headers are the production ones.
- The API's captcha check itself is not exercised in the browser (the back's own tests cover it); the only non-production setting in the stack is `NODE_ENV=test` + `TURNSTILE_ENABLED=false` on the API.
- Mobile performance regressions show up as Lighthouse warnings in the CI log and reports, not as failures.
- Upgrading Playwright means bumping the Docker tag in `e2e/docker/run-in-playwright-image.sh` and `.github/workflows/ci.yml`, then regenerating the baselines.
