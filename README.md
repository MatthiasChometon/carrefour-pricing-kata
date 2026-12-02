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
