# 0018 — Container images, compose stack and a load-test rate-limit profile

- Status: Accepted
- Date: 2026-12-02

## Context

Lot L10 ships the whole stack as containers and adds load tests. Three questions shape the setup:

- **How many images?** The API needs three processes: the migration runner, the demo seed and the HTTP server.
- **How to run k6?** It has to reach the API on the same network as production traffic would, without a local install.
- **What about the throttler?** The API allows 100 requests per minute per IP and per route (ADR 0011). k6 runs in a single container, so all of its traffic comes from one IP. Under that limit, a load test would measure the throttler and not the API.

## Decision

- **Two images, built from the repository root.**
  - `back/Dockerfile` makes `oneprice-api`, with the compiled server, `dist/db/migrate.js` and `dist/db/seed.js`. It comes from `pnpm deploy --prod`. The `migrate` and `seed` compose services reuse this image and override the command, so the migrations always ship with the code that expects them.
  - `front/Dockerfile` makes `oneprice-web`, a Next.js standalone server. The build sets `NEXT_STANDALONE=true`, so `pnpm build` outside Docker is unchanged.
  - Both images are multi-stage and start from `node:24.11.1-alpine3.22` pinned by digest. They run as the `node` user, without npm, corepack or yarn, and with a healthcheck. No secret is baked in.
- **One `docker-compose.yml` for development and the full stack.**
  - `docker compose up postgres` behaves as before: 127.0.0.1:5440, same volume.
  - The full stack chains `postgres` (healthy) → `migrate` (exits 0) → optional `seed` (profile `seed`) → `api` (healthy) → `web`.
  - The database sits on an internal network (`data`). The web container is only on `edge`, so it cannot reach the database.
  - Every application container has a read-only root file system, drops all capabilities, sets `no-new-privileges`, has CPU and memory limits and a restart policy.
  - Settings come from an untracked root `.env`, documented in `.env.example`.
- **k6 runs from the pinned `grafana/k6` image, through an overlay**: `devops/load/compose.load.yml`.
  - It adds a `k6` service under the `load` profile, on the `edge` network.
  - It switches the API to `RATE_LIMIT_PROFILE=load-test`.
  - The scripts are TypeScript, type-checked and linted as the `@oneprice/load` workspace package.
- **A `load-test` rate-limit profile instead of disabling the throttler.**
  - The profile only raises the global limit, to one million per minute. The guard, its headers and the login and refresh limits all stay in place.
  - The configuration accepts the profile **only when `NODE_ENV=test`** (an allow-list: production, development and an unset `NODE_ENV` are all refused), so the overlay sets `NODE_ENV=test`. In this API, `NODE_ENV` only drives that check and the Swagger default. The base compose file pins the API to `NODE_ENV=production` and `RATE_LIMIT_PROFILE=standard`; only the overlay changes them.
  - The `standard` profile is the default everywhere else.
  - The overlay also raises `JWT_TTL` to one hour, and long runs sign in again every 10 minutes, so a soak never runs on an expired token.

## Consequences

- One image to scan and version for the API, at the cost of shipping the seed script in the production image. The seed only runs under the `seed` profile, and it wipes the business tables, as the README warns.
- Load results measure the API and the database through the real guards, minus the one limit that a single-IP generator would hit. The login throttler stays on, so k6 signs in once in `setup()` and shares the token.
- A production or development deployment cannot enable the profile by mistake: the API fails at start-up instead. Only an environment explicitly marked `test` can lift the limit.
- Compose is a development and CI tool here, not the production platform. A real deployment would add TLS in front, a registry, image scanning and orchestrated secrets.

## Alternatives considered

- **Skip the throttler for k6 with a header or an IP allow-list.** Rejected: that is a bypass reachable at run time in production. The profile is decided at start-up and only accepted when `NODE_ENV=test`.
- **Separate migrate and seed images.** Rejected: three builds and a risk of version skew between the schema and the code, for no isolation gain, since all of them use the same database role.
- **Install k6 on the host or in CI with an action.** Rejected: the pinned image gives the same binary on every machine and runs on the compose network, next to the API.
