# OnePrice — pricing rules kata

Pricing rules management (percentage, fixed amount, buy-one-get-one) and SQL effectiveness
reporting, built for the _Carrefour BackEnd JavaScript SQL Kata_.

> Work in progress — the full documentation (installation, approach, architecture, trade-offs)
> lands with the features. The plan lives in [`docs/plans/kata-pricing.md`](docs/plans/kata-pricing.md).

## Requirements

- Node.js 22.12+ (24 recommended, see `.nvmrc`) and pnpm 11 (`corepack enable`)
- Docker (PostgreSQL 17)

## Quick start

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

`back/scripts/` is compiled into `dist` with the app: the OpenAPI generator boots the real Nest
modules, whose decorators need the metadata only `tsc` emits (Node's type stripping has no decorators).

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
| `CAPTCHA_ENABLED`                | server | `false`                       | Sends the Turnstile token as `captchaToken` (see below) |
| `TRUSTED_PROXY_HOPS`             | server | `0`                           | Reverse proxies whose X-Forwarded-For entry is trusted  |
| `SENTRY_DSN`                     | server | unset (Sentry off)            | Server-side error reporting                             |
| `SENTRY_ENVIRONMENT`             | server | `NODE_ENV`                    | Sentry environment name                                 |
| `SENTRY_AUTH_TOKEN`              | build  | unset (no upload)             | Uploads source maps, then deletes them from the output  |
| `SENTRY_ORG`, `SENTRY_PROJECT`   | build  | unset                         | Target of the source-map upload                         |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | Cloudflare's always-pass test | Turnstile widget; a test key is refused in production   |
| `NEXT_PUBLIC_SENTRY_DSN`         | public | unset (Sentry off)            | Browser error reporting, no replay and no personal data |

`CAPTCHA_ENABLED` stays `false` until the API validates `captchaToken`: today it rejects unknown
body fields with a `400`. The widget still runs; only the token is not forwarded. In production the
server refuses to start unless it is `true`, `API_BASE_URL` is set and the site key is a real one.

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

**Bonus features delivered so far:** conflict resolution between rules (priority, stackable
rules), happy-hour time windows, customer segments, an audit trigger on rules and their time
windows, problem+json errors and a committed `openapi.json` checked in CI.

## Demo users

> **Demo only.** These accounts and passwords are public and exist only in the seed, for local
> evaluation. Never seed them in a real environment.

| Role              | E-mail                     | Password                |
| ----------------- | -------------------------- | ----------------------- |
| `pricing_manager` | `manager@oneprice.example` | `demo-manager-password` |
| `data_analyst`    | `analyst@oneprice.example` | `demo-analyst-password` |

Get a token with `POST /auth/token` (`{ "email", "password" }`), then send
`Authorization: Bearer <accessToken>`. Another hash for the seed: `pnpm --filter @oneprice/back db:hash-password <password>`.
