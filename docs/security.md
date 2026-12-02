# Security review

Final pass of lot L10 (2026-12-02), over the API (`back/`), the BFF (`front/`), the container images and the compose stack. Each item says what the code does and where; the [last section](#left-open) lists what stays open, with the reason.

Out of scope here: the client IP chain (`TRUST_PROXY`, `TRUSTED_PROXY_HOPS`, `X-Forwarded-For`), Cloudflare and Turnstile. Lot LS is rewriting that code; this review only states its current state.

## OWASP API Security Top 10 (2023)

| Risk                                                | What the code does                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Status                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| **API1** Broken object level authorization          | Rules, quotes and reports are shared by the whole pricing team: there is no per-user object. Every route is private by default (`JwtGuard` global, `@Public()` only on health and `POST /auth/token`) and path ids go through the `@IdParam()` pipe (positive integers only).                                                                                                                                                                                                                    | Covered by design: no object belongs to one user.            |
| **API2** Broken authentication                      | scrypt password hashes with a decoy hash for unknown e-mails (same time, same message: no enumeration, `issue-access-token.use-case.ts`); HS256 JWT, 15 min by default, verified with a pinned algorithm, issuer, audience, `typ` and required `sub`/`exp` (`jose-token-verifier.ts`); the API refuses to start with a secret under 32 characters. Login throttlers: 20/min per IP, 5/min per IP + e-mail ([ADR 0011](adr/0011-rate-limiting.md)).                                               | Covered. No refresh token and no revocation list: see below. |
| **API3** Broken object property level authorization | Validation with `whitelist` + `forbidNonWhitelisted`: an unknown property is a `400`, so a client cannot set `status`, `version`, `createdBy`… Status changes go through dedicated routes (`/activate`, `/archive`). Responses are built by mappers (`to-pricing-rule-response.ts`), never by spreading rows; the password hash never leaves the repository.                                                                                                                                     | Covered.                                                     |
| **API4** Unrestricted resource consumption          | Global throttler 100 requests/min per IP and route; report refresh 2/min per user; JSON body ≤ 128 KiB, JSON only (no urlencoded parser); `pageSize` ≤ 100, top rules `limit` ≤ 50, a quote ≤ 100 lines; Postgres `statement_timeout` and query timeout (5 s by default), pool of 10 connections; container CPU and memory limits in compose.                                                                                                                                                    | Covered. Counters are per instance (ADR 0011).               |
| **API5** Broken function level authorization        | `@Roles()` on every business route: writes and status changes `pricing_manager` only, reads and reports `pricing_manager` + `data_analyst`, refresh `pricing_manager`. `RolesGuard` runs after `JwtGuard` and refuses with a `403` problem. E2E tests cover the analyst being refused every write.                                                                                                                                                                                               | Covered.                                                     |
| **API6** Unrestricted access to sensitive flows     | The sensitive flow is sign-in: throttled per IP and per account; a CAPTCHA (Turnstile) on the sign-in form is in progress in lot LS. Activation is a deliberate second step after drafting, with optimistic locking (`version`).                                                                                                                                                                                                                                                                 | Partly: CAPTCHA pending (LS).                                |
| **API7** Server side request forgery                | The API makes no outgoing request built from user input. The BFF only calls `API_BASE_URL`, fixed by configuration.                                                                                                                                                                                                                                                                                                                                                                              | Not applicable.                                              |
| **API8** Security misconfiguration                  | helmet headers on the API; CORS allow-list (`CORS_ORIGINS`), no credentials mode; `x-powered-by` off on both apps; Swagger UI off in production; errors are RFC 9457 problems without stack traces (500s say "internal error", the details go to the logs with the correlation id); environment validated with zod at start-up. **Fixed in L10:** API responses now default to `Cache-Control: no-store` (`no-store.middleware.ts`); the reports keep `private, no-cache` with ETags on purpose. | Covered.                                                     |
| **API9** Improper inventory management              | One API version, its contract committed as `back/openapi.json` and checked in CI (the generated document must match); the front's client types are generated from it and checked too. Health routes are the only public ones.                                                                                                                                                                                                                                                                    | Covered.                                                     |
| **API10** Unsafe consumption of APIs                | The only third party is Turnstile's verification, owned by lot LS. Database rows are mapped with explicit types; Postgres errors are mapped to `409`/`422`, never echoed.                                                                                                                                                                                                                                                                                                                        | Covered for the API; Turnstile in LS.                        |

## HTTP headers

Measured on the compose stack (`curl -I`), 2026-12-02.

- **API** (helmet defaults): `Content-Security-Policy: default-src 'self'; …; frame-ancestors 'self'; object-src 'none'; …; upgrade-insecure-requests`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control: no-store` (L10), `X-RateLimit-*`, `X-Request-Id`. The API only serves JSON, so its CSP only matters for the Swagger UI outside production.
- **Web** (`front/security/security-headers.ts` + `proxy.ts`): per-request nonce CSP with `'strict-dynamic'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, Turnstile as the only third party and Sentry's ingest host only when configured; `upgrade-insecure-requests` and HSTS (2 years) in production; `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone, geolocation and payment; dynamic pages are `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` (Next.js default for dynamic rendering).
- `style-src 'unsafe-inline'` stays: Next.js, Radix and Turnstile set inline style attributes, which nonces cannot cover. Scripts are the real XSS vector and they are nonce-only.

## Cookies

The JWT lives in the BFF's cookies only ([ADR 0008](adr/0008-jwt-roles-and-bff.md), `front/auth/session-cookie-options.ts`): `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`, `Max-Age` = the token lifetime. The browser never reads the token and never calls the API directly. `NEXT_LOCALE` is the only other cookie, not sensitive. Sign-out and any `401` from the API clear the session cookies.

## Secrets

- No secret in the repository: `.env*` files are git-ignored except the `.env.example` files, which hold empty values or local-only defaults. The demo accounts of the seed are public by design (README) and only created by `--profile seed`.
- No secret in an image: `.dockerignore` excludes every `.env*` (except examples), the build stages receive only the public `NEXT_PUBLIC_*` values, and `docker history` shows no secret. Runtime secrets (`JWT_SECRET`, the database password) come from the untracked root `.env` through compose.
- The API refuses to start without a JWT secret of 32+ characters; the web refuses to start in production without CAPTCHA settings. CI fails if a server-only value reaches `.next/static` (bundle canary).
- Logs (pino) never contain the `Authorization` header, cookies or bodies.

## Rate limits

| Limit                     | Key                  | Value                        | Where                                 |
| ------------------------- | -------------------- | ---------------------------- | ------------------------------------- |
| Global (`default`)        | client IP + route    | 100/min (`standard` profile) | `app.module.ts`, `RATE_LIMIT_PROFILE` |
| Login per IP (`login-ip`) | client IP            | 20/min                       | `auth-rate-limit.constants.ts`        |
| Login per account         | client IP + e-mail   | 5/min                        | `auth-rate-limit.constants.ts`        |
| Report refresh            | user (token subject) | 2/min                        | `RefreshRateLimitGuard`               |

The `load-test` profile (L10, [ADR 0018](adr/0018-container-images-and-load-test-profile.md)) lifts only the global limit so that k6, whose traffic all comes from one container IP, measures the API and not the throttler. The configuration refuses it when `NODE_ENV=production`; the login and refresh limits never change.

## Dependencies

`pnpm audit --prod` on 2026-12-02, at the repository root:

```text
No known vulnerabilities found
```

Dev dependencies are not shipped: the API image holds `pnpm deploy --prod` output only, the web image the Next.js standalone trace.

## Containers

| Control                     | API / migrate / seed                                     | Web                                       | Postgres                                                                 |
| --------------------------- | -------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------ |
| Base image                  | `node:24.11.1-alpine3.22`, pinned by digest              | same                                      | `postgres:17-alpine` (17.10), pinned by digest                           |
| User                        | `node` (uid 1000), app files owned by root: not writable | `node`, same                              | `postgres` (the image's entrypoint drops root)                           |
| Root file system            | read-only, `/tmp` tmpfs 16 MB                            | read-only, `/tmp` and `.next/cache` tmpfs | writable (data directory, sockets)                                       |
| Capabilities                | all dropped, `no-new-privileges`                         | same                                      | default set (the entrypoint needs `chown`/`setuid`), `no-new-privileges` |
| Package managers in runtime | npm, npx, corepack, yarn removed                         | same                                      | n/a                                                                      |
| Network                     | `data` (internal, no route out) + `edge`                 | `edge` only: cannot reach the database    | `data` + `default` for the host port                                     |
| Published ports             | `127.0.0.1:4010`                                         | `127.0.0.1:3000`                          | `127.0.0.1:5440`                                                         |
| Limits                      | 2 CPUs / 512 MB (migrate, seed: 1 CPU / 256 MB)          | 1 CPU / 512 MB                            | 2 CPUs / 1 GB                                                            |
| Healthcheck, restart        | `/health/ready`, `unless-stopped`                        | `/en/sign-in`, `unless-stopped`           | `pg_isready`, `unless-stopped`                                           |
| Logs                        | `local` driver, 3 × 10 MB                                | same                                      | default                                                                  |

## Left open

| Item                                                                     | Why it stays open                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Separate database roles (API read/write, analyst read-only on the views) | Planned for L10 in `architecture.md`; it needs a migration creating roles and grants plus a second `DATABASE_URL`, and the reports run through the same API process today, so the gain is small. The API still connects as the database owner. |
| Sign-in through the web container fails until lot LS lands               | The web image runs in production mode, which requires the CAPTCHA, and the API does not accept `captchaToken` yet. The API, the k6 runs and every other page work; LS owns the fix.                                                            |
| Client IP behind proxies, Cloudflare, Turnstile                          | Owned by lot LS (rewritten in parallel). Compose keeps `TRUST_PROXY=0` and `TRUSTED_PROXY_HOPS=0`: nothing in front of the containers, so forwarded headers are not trusted.                                                                   |
| No token revocation, no refresh token                                    | 15-minute tokens and a server-side cookie bound the exposure; revocation would need a denylist store (Redis) for a stateless API. Production would move to the group's OIDC provider (`architecture.md`, section 11).                          |
| Rate-limit counters in memory, per instance                              | Exact for the single instance of the kata; the Redis store is the documented scale-out path (ADR 0011).                                                                                                                                        |
| `typescript` (23 MB) in the API's production dependencies                | Pulled in by `@nestjs/swagger` at run time; removing it means patching a framework dependency. Size, not exposure: it is never executed on user input.                                                                                         |
| Web served over plain HTTP by compose, with production CSP and HSTS      | `upgrade-insecure-requests` and HSTS are right for the real site; on `http://localhost` browsers treat the origin as trustworthy and ignore both. A real deployment puts TLS in front (reverse proxy or Cloudflare).                           |
| Postgres password default `oneprice` when the root `.env` sets none      | Kept so that `docker compose up postgres` works as before without any file. The port is bound to `127.0.0.1` and the full stack documents setting `POSTGRES_PASSWORD`.                                                                         |
| Images are not scanned nor signed in CI                                  | The CI builds them without pushing; a scanner (Trivy, Docker Scout) and signing (cosign) belong with a registry push, which the kata does not have.                                                                                            |
