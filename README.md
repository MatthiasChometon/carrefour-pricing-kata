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
cp .env.example .env
pnpm install
pnpm db:up
pnpm --filter @oneprice/back dev
```
