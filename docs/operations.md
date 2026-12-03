# Operations

Settings and pipelines a deployment or a CI needs. Starting the app locally is in the
[README](../README.md); the reasons behind each setting are in the ADRs linked below.

## Web app (BFF) settings

Set in `front/.env.local` for development, or as container environment variables.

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

The BFF always forwards the Turnstile token as `captchaToken`, which the API verifies
([ADR 0015](adr/0015-sentry-turnstile-cloudflare.md)). In production the server refuses to start
unless `API_BASE_URL` is set and the site key is a real one.

**Client IP.** `proxy.ts` keeps only the X-Forwarded-For entry written by the
`TRUSTED_PROXY_HOPS` proxies in front of Next.js (none by default: the socket address), and the
BFF forwards it. Set the API's proxy settings below so that address drives its rate limits.

## API edge and observability settings

Set in `back/.env`; `back/.env.example` documents every variable, and the API refuses to start on
an invalid one ([ADR 0015](adr/0015-sentry-turnstile-cloudflare.md)).

| Variable                                | Default                              | Purpose                                                                                                         |
| --------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `TRUST_PROXY`                           | `0`                                  | Proxy hop count, for a fixed chain without known ranges (refused with the two settings below)                   |
| `TRUSTED_PROXY_RANGES`                  | empty                                | Comma separated CIDRs of the BFF's egress addresses, whose `X-Forwarded-For` is believed hop by hop             |
| `TRUST_CF_CONNECTING_IP`                | `false`                              | Trust Cloudflare's IP ranges as proxies and take the visitor IP from `CF-Connecting-IP` (needs `TRUST_PROXY=0`) |
| `CLOUDFLARE_IP_RANGES`                  | committed copy of cloudflare.com/ips | Comma separated CIDRs replacing Cloudflare's published ranges                                                   |
| `TURNSTILE_ENABLED`                     | `true`                               | Require a Turnstile `captchaToken` on `POST /auth/token`                                                        |
| `TURNSTILE_SECRET_KEY`                  | Cloudflare's test secret             | Turnstile secret; the example value always passes, production refuses it and `TURNSTILE_ENABLED=false`          |
| `TURNSTILE_EXPECTED_HOSTNAMES`          | empty (no check)                     | Comma separated hosts the widget may be solved on; the widget's action must be `login`                          |
| `SENTRY_DSN`                            | empty (off)                          | Report unexpected `5xx` to Sentry; only loaded by `pnpm start` (`node --import`)                                |
| `SENTRY_ENVIRONMENT` / `SENTRY_RELEASE` | `NODE_ENV` / unset                   | Tags of the Sentry events                                                                                       |
| `SENTRY_TRACES_SAMPLE_RATE`             | `0.1`                                | Share of requests traced, 0 to 1                                                                                |

The BigQuery export settings (`BIGQUERY_*`) are described in
[ADR 0019](adr/0019-bigquery-export.md); without them `POST /reports/exports` answers `503`.

**HSTS.** helmet sends `Strict-Transport-Security` on every answer. Browsers ignore it over plain
HTTP (RFC 6797 §8.1), so it is harmless on `http://localhost`; in a deployment TLS ends at the edge
(Cloudflare or a reverse proxy) and the header then does its job.

## Containers

`docker-compose.yml` runs PostgreSQL, a one-shot migration, an optional seed, the API and the web
app ([ADR 0018](adr/0018-container-images-and-load-test-profile.md)). Every port is bound to
`127.0.0.1`; the database sits on an internal network that only the API joins. The development
database (`pnpm db:up`) is hardened like the stack one (`no-new-privileges`, CPU and memory
limits) and restarts with Docker.

Each stack has its own compose project, so a seed never wipes another stack's database: the
development database and `pnpm stack:*` use the default project, `pnpm demo:*` uses
`oneprice-demo`, `pnpm load:*` uses `oneprice-load`. To run one more stack beside them, give it a
project name and ports, for instance
`COMPOSE_PROJECT_NAME=oneprice-ci POSTGRES_PORT=5450 API_PORT=4050 WEB_PORT=3050 pnpm stack:seed`.
The image tags (`oneprice-api:local`, `oneprice-web:local`) are shared by every project on the
host: the second stack rebuilds and reuses them.

## Continuous integration

Two equivalent pipelines run the same pnpm scripts: `.github/workflows/ci.yml` on GitHub (jobs
`quality`, `e2e`, `containers`) and `.gitlab-ci.yml` on GitLab (one job per check).

- format, lint, typecheck and `pnpm audit --prod` (GitLab `format`, `lint`, `typecheck`, `audit`);
- `pnpm test` (GitLab `unit`), then `pnpm --filter @oneprice/back test:integration` against a
  PostgreSQL 17 service (GitLab `back-integration`);
- `pnpm build` with three drift checks: the committed `back/openapi.json`, the generated
  `front/shared/api/schema.ts`, and no server-only setting in the client bundle (GitLab `build`);
- Playwright in the pinned image against the real API, with the visual baselines, reports kept
  7 days (GitHub `e2e`, GitLab `front-e2e`);
- `containers`: the compose stack, the demo overlay and the k6 smoke. On GitLab it runs on
  `docker:dind` and is **manual**, since it needs a privileged runner. Its 20-minute timeout on
  GitHub is kept on purpose: the job takes 2–4 minutes, and the one run that hit the limit was
  stalled downloading pnpm, which a longer timeout would only hide.

Vitest results show in the merge request as JUnit. No variable is required: the pipelines use
throwaway test values only. These optional CI/CD variables (masked, protected for the default
branch) are read when set; production checks stay on whatever is set (no test key is accepted by
the images):

| Variable                                            | Job          | Purpose                                                                  |
| --------------------------------------------------- | ------------ | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`                    | `containers` | A real Turnstile site key instead of the public placeholder              |
| `NEXT_PUBLIC_SENTRY_DSN`                            | `build`      | Web browser Sentry DSN, baked into the client bundle                     |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | `build`      | Upload the front source maps to Sentry; without them nothing is uploaded |

`TURNSTILE_SECRET_KEY`, `SENTRY_DSN`, `API_SENTRY_DSN` and the `BIGQUERY_*` settings are runtime
settings of a deployment, never needed by the pipelines: the tests use fakes and the load overlay
runs the API with Turnstile off.
