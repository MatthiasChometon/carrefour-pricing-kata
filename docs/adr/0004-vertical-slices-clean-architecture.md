# 0004 — Vertical slices, Clean Architecture inside each slice

- Status: Accepted
- Date: 2026-12-02

## Context

The kata imposes a Clean Architecture with domain, application and infrastructure layers. Organising the whole code base by layer (`src/domain`, `src/application`, …) scatters one feature across the tree and grows folders nobody owns.

## Decision

- Organise the back-end by **business capability** (`pricing-rule/`, `quote/`, `report/`, `catalog/`, `auth/`, `health/`, plus `shared/`). Each slice contains `domain/`, `application/` and `infrastructure/`.
- **Dependency rule**: `domain` depends on nothing outside itself (no framework, no driver); `application` depends on `domain`; `infrastructure` implements domain ports. Enforced by ESLint `no-restricted-imports`, so a violation fails CI.
- Ports are **abstract classes**: they define the contract and serve as Nest injection tokens without adding decorators to the domain.

## Consequences

- One feature = one folder; reviewing or deleting a feature stays local.
- Business logic is unit-tested in milliseconds without Nest or PostgreSQL.
- Slices talk to each other through domain ports only, never through another slice's infrastructure.
