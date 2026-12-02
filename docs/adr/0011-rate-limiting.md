# 0011 — Rate limiting with an in-memory store, keyed per client

- Status: Accepted
- Date: 2026-12-02

## Context

The API is public on the internet behind the front-end's BFF. Two abuses matter for a pricing back office:

- **Password guessing** on `POST /auth/token`, the only route that accepts credentials.
- **Request floods** on every other route, authenticated or not, that would load the database.

The kata runs as a single API instance. Production would run several instances behind a load balancer and the BFF (ADR 0008), so the API sees the proxy's address unless it is told which `X-Forwarded-For` hops to trust.

## Decision

- **`@nestjs/throttler`, registered as the first global guard**, before `JwtGuard`: an anonymous burst on a private route gets `429`, not an endless stream of cheap `401`s. An e2e test sends 101 tokenless requests to a private route and expects the last one to be `429`.
- **Global limit (`default` throttler): 100 requests per minute per client IP and per route.** The throttler key holds the controller and handler names, so each route has its own budget: a burst on one route does not starve the others.
- **Login limits: two more named throttlers that add to the global one.** A route-level `@Throttle({ default: ... })` would replace the global limit instead.
  - `login-ip`: 20 attempts per minute per client IP, whatever the e-mails, against password spraying.
  - `login-account`: 5 attempts per minute per client IP and normalised e-mail (trimmed, lower-cased), against guessing one account. Keying on the pair stops one office behind a shared IP from locking every colleague out.
  - Both are declared once in `ThrottlerModule` and skipped (`skipIf`) on every route except the one marked `@LoginRateLimited()`, `POST /auth/token`.
- **Report refreshes: 2 per minute per user** (L6). The global guard runs before `JwtGuard`, so it only knows the IP; `POST /reports/refresh` adds a route guard (`RefreshRateLimitGuard`) that runs after authentication and keys the same throttler storage on the token subject, on the IP without one. Two managers behind one proxy each get their own two refreshes.
- **The client IP comes from `req.ip`.** By default (`TRUST_PROXY=0`, no ranges) `X-Forwarded-For` is ignored and nobody can spoof their way around the limit. Behind the BFF, list its egress addresses in `TRUSTED_PROXY_RANGES` (CIDRs): Express then walks `X-Forwarded-For` hop by hop and stops at the first address outside those ranges (and Cloudflare's, ADR 0015). The BFF forwards the browser's IP in `X-Forwarded-For`; ADR 0015 lists which header gives the visitor for each chain (direct, BFF, Cloudflare, Cloudflare then BFF, BFF then Cloudflare). _Amended by ADR 0015:_ the `TRUST_PROXY` hop count is kept for compatibility only, used when no range is configured, and refused together with ranges.
- **The counters live in memory, per instance.** That is exact for one instance and needs no extra infrastructure.
- **A throttled request is an RFC 9457 problem** (ADR 0009) with a `Retry-After` header.

## Consequences

- With N instances, a client effectively gets N times the limit. **Scale-out path:** plug a shared store (`@nest-lab/throttler-storage-redis` on Redis) into `ThrottlerModule`. The guards, keys and limits stay as they are.
- Counters reset on restart, which is acceptable for brute-force braking. It does not replace account lockout or alerting on repeated failures.
- A wrong proxy setting is a security bug. Missing, every client shares the proxy's IP and gets throttled together. Too broad, clients can forge their IP: a hop count trusts whatever peer connects, which is why ranges are preferred, and ranges wider than `/8` (IPv4) or `/16` (IPv6) are refused at startup. Both are documented in `back/.env.example`.
- **Swagger UI follows the same "small public surface" idea.** `SWAGGER_ENABLED` defaults to on outside production and off in production. The committed `back/openapi.json` is the contract either way.
