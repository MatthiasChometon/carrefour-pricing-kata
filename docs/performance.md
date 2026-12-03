# Performance

Load tests of the API with [k6](https://grafana.com/docs/k6/), run against the compose stack ([ADR 0018](adr/0018-container-images-and-load-test-profile.md)). The scripts live in [`devops/load/`](../devops/load/). The commands are in the [README](../README.md#load-tests).

## Scope: the API, not the BFF

k6 calls the API directly (`BASE_URL`, port 4010 in the compose stack), not the Next.js BFF. The API is the shared, stateful part: every page and every Server Action ends in one of its endpoints, and its budgets are set to leave the BFF the rest of the 1 s navigation budget (table below). The BFF holds no state, so adding containers scales it; its own render time is measured page by page by the Lighthouse run (`pnpm lighthouse`, see [`testing.md`](testing.md)) and the Playwright interaction-latency spec. A k6 scenario through the BFF would also have to drive Server Actions (form posts with an action id that changes at each build), which ties the scripts to a front-end build. That is a deliberate scope decision, not a gap left by accident: if the BFF ever does more than render and forward, a scenario through it is the next step.

## Budgets

The budgets come from UX research, not from what the code measures today ([`devops/load/budgets.ts`](../devops/load/budgets.ts)). A slower endpoint is a bug: k6 exits with code 99 and the job fails. Loosening a budget is a product decision, not a test fix.

The UX limits behind them:

- **100 ms**: an answer feels instantaneous (Nielsen, 0.1 s).
- **400 ms**: the Doherty threshold. Past it, people stop feeling that they are in a conversation with the system.
- **1 s**: the user's flow of thought stays uninterrupted (Nielsen, 1 s). The main content of a page has to be there by then, server rendering and network included.

| Endpoint (`name` tag)                             | p95        | p99    | Why                                                                                                                                             |
| ------------------------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `health`                                          | 100 ms     | 200 ms | The orchestrator probes it every few seconds, so it must answer instantly.                                                                      |
| `rules_list`, `rule_get`, the four reports        | 300 ms     | 1 s    | The BFF renders these pages on the server and needs the rest of the 1 s navigation budget for its own render and the network.                   |
| `quote` (1 to 12 lines), `quote_large` (50 lines) | 300 ms     | 1 s    | The basket simulator re-prices while the user edits the basket. It is a read, and 50 lines is the upper bound of `architecture.md`, section 10. |
| `rule_create`, `rule_update`, `rule_delete`       | 400 ms     | 1 s    | The Doherty threshold for a whole mutation. The optimistic UI covers the wait for the server's confirmation.                                    |
| `sign_in`                                         | 1 s        | 1 s    | scrypt is slow on purpose, to make brute force costly. Signing in happens once and only has to fit the 1 s flow limit.                          |
| Errors                                            | ≤ 1 %      |        | Under the expected load. The smoke test allows none.                                                                                            |
| Degraded (spike, stress)                          | 1 s, ≤ 5 % |        | Past the expected load the service may degrade, but it must stay usable: p95 within the 1 s flow limit on every endpoint.                       |

Each endpoint has its own threshold, so a slow route cannot hide behind fast ones. The p99 keeps the slow tail inside the 1 s flow limit.

## Scenarios

Every scenario signs in once in `setup()` and shares the token. A sign-in per iteration would measure scrypt and hit the login throttler. On long runs each virtual user renews its token about 10 minutes after it was issued, at a random moment over 3 minutes so the renewals stay under the login limits; a throttled renewal (429) is not a failed request, keeps the old token and retries 30 s later. The load overlay also sets `JWT_TTL=3600`, so a 15-minute soak never needs a renewal; the renewal keeps longer runs valid whatever the TTL. The teardown signs in afresh and its requests are tagged `teardown`, outside every endpoint threshold.

Each iteration then runs one **user journey**, drawn with these weights:

- **45 % quote a basket**: 1 to 12 distinct products, or a 50-line basket one time in ten, in a random customer segment.
- **30 % browse rules**: a filtered list (by status, kind and segment, category, active date or page), then the detail of the first rule.
- **17 % read reports**: effectiveness, top rules, daily and uplift over the last three months of seeded sales (September to November 2026), in a random segment. The materialized-view refresh is excluded, because it is limited to 2 per minute on purpose.
- **8 % edit a draft**: create a `k6 load test …` percentage draft that starts in 2027, update it, then delete it.
  - The drafts are never activated, so quotes and reports do not see them.
  - `teardown()` sweeps any draft that an interrupted run left behind.

| Scenario     | Shape                                                         | Thresholds                                                                   | In CI |
| ------------ | ------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----- |
| `smoke`      | 1 user, 10 journeys covering every flow, plus `/health/ready` | budgets, 0 % errors                                                          | yes   |
| `load`       | ramps to 20 journeys/s in 30 s, then holds for 3 min          | budgets, ≤ 1 % errors                                                        | no    |
| `spike`      | 10 → 60 → 10 journeys/s within 1 min 40 s                     | degraded                                                                     | no    |
| `stress`     | steps of 20, 50 and 80 journeys/s, 1.5 min each               | degraded                                                                     | no    |
| `soak`       | 15 journeys/s for 15 min                                      | budgets, ≤ 1 % errors                                                        | no    |
| `breakpoint` | ramps from 5 to 400 journeys/s over 10 min                    | read p95 300 ms, write p95 400 ms, 1 % errors, **abort** on the first breach | no    |

20 journeys per second is about 37 requests per second, which is several times what a pricing team of a few dozen people would send. `TIME_SCALE` divides every duration and `RATE_SCALE` multiplies every rate. Both are used for the short runs below.

## Keeping the throttler out of the measure

The API allows 100 requests per minute per client IP and per route (ADR 0011). Every k6 request comes from the same container IP, so a real load test would mostly measure `429`s. The throttler is **not disabled**:

- `devops/load/compose.load.yml` starts the API with `RATE_LIMIT_PROFILE=load-test` (on top of `devops/compose.non-prod.yml`, the overlay it shares with the demo: `NODE_ENV=test`, Turnstile off). That profile raises only the global limit, to 1,000,000 per minute (`X-RateLimit-Limit: 1000000`). The guard still runs on every request, so its cost is part of the measure.
- The configuration **accepts `load-test` only when `NODE_ENV=test`** (an allow-list: production, development and an unset `NODE_ENV` are refused). The non-prod overlay sets `NODE_ENV=test`, which in this API only drives that check and the Swagger default; Swagger stays off. Any other deployment that sets the profile fails at start-up.
- The login limits (20/min per IP, 5/min per account) and the report-refresh limit (2/min per user) do not change. That is why k6 signs in once per run (plus one staggered renewal per virtual user every ~10 minutes) and never refreshes the reports.

## Results — 2026-12-02

Stack built from this branch, seeded with the demo data ([seed](data-model.md#seed): 2,160 products, 300,170 sale lines from June to November 2026). Exit code 0 means every threshold held.

| Run                                          | Requests | RPS  | Errors | p95 all | p99 all | Slowest endpoint at p95 | Exit                |
| -------------------------------------------- | -------- | ---- | ------ | ------- | ------- | ----------------------- | ------------------- |
| smoke (1 user × 10)                          | 110      | 69   | 0 %    | 38 ms   | 48 ms   | `report_uplift` 47 ms   | 0                   |
| load (20 journeys/s, 3 min 30 s)             | 7,693    | 36.6 | 0 %    | 44 ms   | 59 ms   | `report_uplift` 68 ms   | 0                   |
| spike, `TIME_SCALE=2` (peak 60 journeys/s)   | 3,377    | 67.4 | 0 %    | 41 ms   | 62 ms   | `report_uplift` 70 ms   | 0                   |
| stress, `TIME_SCALE=2` (up to 80 journeys/s) | 12,902   | 86.0 | 0 %    | 413 ms  | 788 ms  | `report_uplift` 823 ms  | 0 (degraded budget) |
| soak, `TIME_SCALE=6` (2 min 35 s at 15/s)    | 4,433    | 28.6 | 0 %    | 47 ms   | 72 ms   | `report_uplift` 82 ms   | 0                   |
| breakpoint, `TIME_SCALE=2`                   | 4,692    | 80.3 | 0 %    | 347 ms  | 568 ms  | `report_uplift` 617 ms  | 99, aborted at 58 s |

Load, per endpoint at p95 (p99):

- `quote` 8.7 ms (11.9) and `quote_large` 11.2 ms (18.1)
- `rules_list` 7.4 ms (9.3) and `rule_get` 5.8 ms (7.4)
- reports:
  - `report_daily` 9.8 ms (13.2)
  - `report_effectiveness` 34.7 ms (48.4)
  - `report_top` 37.0 ms (52.5)
  - `report_uplift` 67.9 ms (93.7)
- writes: `rule_create` 17.8 ms (21.8), `rule_update` 18.1 ms (20.3), `rule_delete` 11.3 ms (15.1)
- `sign_in` 70 ms (a single request)

### Reading the results

- **The expected load is far inside the budgets.** At 20 journeys/s the slowest endpoint uses less than a quarter of its 300 ms budget. Quotes stay around 10 ms even with 50-line baskets: the single SQL query of the price engine holds.
- **Capacity within budget: about 80 journeys/s (≈ 160 requests/s)** on this machine, with the API limited to 2 CPUs and 512 MB.
  - The breakpoint run aborted at 81 journeys/s, when the read p95 crossed 300 ms.
  - The stress step at 80 journeys/s agrees: it stays inside the degraded budget but not inside the normal one.
  - That is about four times the load scenario.
- **The bottleneck is the uplift report** (`report_uplift`), then effectiveness and top rules. They aggregate the sales tables live, and their p95 climbs first while quotes and rule reads stay fast.
  - The next step would be to precompute uplift per day in the materialized view, or cache it per window behind its ETag.
  - Not done in this lot: it is a query change and outside the 20 journeys/s target.
- **No errors in any run**, including past the breakpoint: the API slows down instead of failing. The connection pool (10) and the statement timeout (5 s) were never reached.
- The short runs (`TIME_SCALE`) keep every rate and only shorten the holds. A 2.5-minute soak shows no drift, but it cannot reveal a slow leak: the full-length runs below cover that.

## Full-length results — 2026-12-02 (final test pass)

Every scenario at its real duration (`TIME_SCALE=1`), one after the other on a fresh stack from `main` after L8/L9, same seed and machine as above. The front-end campaign (Playwright, Lighthouse) and other dev stacks ran on the host at the same time, so the tails are noisier than in the first table.

| Run                                   | Requests | RPS  | Errors | p95 all | p99 all | Slowest endpoint at p95 (p99) | Exit                                    |
| ------------------------------------- | -------- | ---- | ------ | ------- | ------- | ----------------------------- | --------------------------------------- |
| smoke (1 user × 10)                   | 123      | 56.1 | 0 %    | 54 ms   | 83 ms   | `report_uplift` 67 ms (70)    | 0                                       |
| load (20 journeys/s, 3 min 30 s)      | 7,728    | 36.8 | 0 %    | 47 ms   | 67 ms   | `report_uplift` 79 ms (96)    | 0                                       |
| spike (peak 60 journeys/s)            | 6,892    | 68.8 | 0 %    | 58 ms   | 97 ms   | `report_uplift` 107 ms (183)  | 0                                       |
| stress (up to 80 journeys/s, 5.5 min) | 26,546   | 88.4 | 0 %    | 267 ms  | 483 ms  | `report_uplift` 501 ms (717)  | 0 (degraded budget)                     |
| soak (15/s for 15 min 30 s)           | 27,207   | 29.3 | 0 %    | 61 ms   | 154 ms  | `rule_create` 141 ms (381)    | 0                                       |
| breakpoint                            | 10,639   | 86.7 | 0 %    | 314 ms  | 609 ms  | `report_uplift` 598 ms (903)  | 99, aborted at 2 min 2 s, 85 journeys/s |

- **The full soak holds**: no error over 27,207 requests, every endpoint inside its budget (worst p99: `rule_create` 381 ms against 1,000 ms), and 39 sign-ins, so the staggered token renewal ran without a throttled failure. Its p99 tails are about twice the load run's: the summary does not separate a slow drift from the noise of the shared host, so a time-series export (`--out csv`) would be the next check if this ever matters.
- **Capacity is unchanged**: the breakpoint broke the read p95 at about 85 journeys/s, in line with the 80 journeys/s measured before, and the uplift report is still the first endpoint to climb.
- `health` is called by the smoke flow only; in the other scenarios its threshold has an empty series and passes trivially.

### Machine notes

- **Host**: Windows 11, Intel Core i7-12700H (14 cores, 20 threads), 15.7 GB RAM, Docker Desktop 29.6.1 on WSL 2 with 16 CPUs and 8.3 GB of memory.
- **Container limits** (compose): API 2 CPUs and 512 MB, Postgres 2 CPUs and 1 GB, k6 2 CPUs and 512 MB.
- **Network**: k6 calls `http://api:4010` on the `edge` network, so no host port is crossed.
- **Not a quiet machine**: another dev stack (an API, a front-end and a Postgres) was running on the same host during the runs. Absolute numbers will vary by about ±20 % between runs. Compare runs on the same machine.
- **Image versions**: `grafana/k6` 2.4.0, `postgres:17-alpine` 17.10, Node 24.11.1, all pinned by digest.
