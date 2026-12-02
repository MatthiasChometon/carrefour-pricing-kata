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

## Demo users

> **Demo only.** These accounts and passwords are public and exist only in the seed, for local
> evaluation. Never seed them in a real environment.

| Role              | E-mail                     | Password                |
| ----------------- | -------------------------- | ----------------------- |
| `pricing_manager` | `manager@oneprice.example` | `demo-manager-password` |
| `data_analyst`    | `analyst@oneprice.example` | `demo-analyst-password` |

Get a token with `POST /auth/token` (`{ "email", "password" }`), then send
`Authorization: Bearer <accessToken>`. Another hash for the seed: `pnpm --filter @oneprice/back db:hash-password <password>`.
