# 0020 — A dedicated `e2e` package drives the production stack

- Status: Accepted
- Date: 2026-12-02

## Context

Lot L9 adds browser tests: Playwright behaviour specs, axe-core scans, visual regression and Lighthouse budgets. They must run against what ships: `next build && next start` for the front, the built API, a real Postgres database migrated and seeded for the run.

Three constraints shaped the set-up:

- **Neither app owns the scenario.** A sign-in spec needs the API, its database and the front; putting it in `front/` would make the front package start and seed the back. The front's Vitest also collects every `*.test.ts` under `front/`.
- **The production front refuses to start without a captcha.** At runtime with `NODE_ENV=production`, `CAPTCHA_ENABLED` must be `true` and Cloudflare's test site keys are rejected (the check runs in the proxy, from the compiled bundle). Until lot LS merges, the API also rejects a `captchaToken` field. A real Turnstile challenge cannot be solved by a robot, and a test must not depend on a third party.
- **Screenshots depend on the system.** Fonts, hinting and anti-aliasing differ between Windows, macOS and Linux: baselines rendered on one never match another.

## Decision

- **A workspace package `e2e/` (`@oneprice/e2e`)** holds the Playwright config, the stack orchestration (`stack/`), the helpers (`testing/`: page objects, fixtures, axe, Turnstile stub, visual settings), the specs and the Lighthouse runner. It depends on neither app's code: it starts their builds as processes and talks HTTP, like a user.
- **The stack**: `globalSetup` creates the dedicated database if needed (`E2E_DATABASE_URL`, default `oneprice_e2e`, never the dev database), then migrates and seeds it with the back's own scripts. Playwright's `webServer` starts `node back/dist/main.js` (`NODE_ENV=production`, `TURNSTILE_ENABLED=false`) and `next start` on the production build. The same server list feeds the Lighthouse runner.
- **Captcha**: the front is built with a non-test site key that only exists for these tests and served with `NODE_ENV=test` and `CAPTCHA_ENABLED=false`, which relaxes the production start-up rules without changing the compiled bundle. In the browser, Cloudflare's `api.js` is replaced by a local stub with the same global API (`turnstile.render`, `reset`, `remove`...) that solves at once. Every other request leaving the stack is aborted, so a run is hermetic.
- **Sessions**: a `setup` project signs each role in once through the real form and saves its cookies (`e2e/.auth/<role>.json`); specs start from them. That also keeps the run under the API's login rate limits (ADR 0011).
- **Visual baselines are Linux-only**, rendered in the pinned image `mcr.microsoft.com/playwright:v<same version as @playwright/test>-noble`, locally through `pnpm e2e:docker` and in CI by running the job in that container. Elsewhere the visual specs are skipped with a message pointing to the Docker command.
- **INP** has no lab equivalent in Lighthouse (no user input): Lighthouse asserts LCP, CLS and Total Blocking Time (INP's lab proxy), and a Playwright spec measures real interactions with the Event Timing API against the 200 ms budget.

## Consequences

- One `pnpm e2e` runs the whole browser suite from the repository root; the apps keep their own fast unit tests.
- The front served in the tests is the production bundle, but its server runs with `NODE_ENV=test`: the session cookie is not `Secure` over `http://127.0.0.1`. HSTS, CSP and the other headers are the production ones.
- Once LS merges, the API checks Turnstile tokens: the stack keeps `TURNSTILE_ENABLED=false` on the API, so nothing changes for the tests; turning the front's `CAPTCHA_ENABLED` on would need the API to accept the stub token (Cloudflare's always-pass secret key) — revisit then.
- Upgrading Playwright means bumping the Docker tag in `e2e/docker/run-in-playwright-image.sh` and `.github/workflows/ci.yml`, then regenerating the baselines.
