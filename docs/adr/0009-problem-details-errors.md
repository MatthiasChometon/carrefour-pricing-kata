# 0009 — RFC 9457 Problem Details for every error

- Status: Accepted
- Date: 2026-12-02

## Context

The kata asks for an error-handling middleware. Clients (the front-end, the checkout) need one predictable error shape to display messages and map field errors to form inputs.

## Decision

- One **global exception filter** converts every error into `application/problem+json` (RFC 9457): `type`, `title`, `status`, `detail`, `instance`, plus `errors[]` for field-level validation.
- Domain errors are typed classes (`PricingRuleNotFound`, `InvalidStatusTransition`, `StaleVersion`…) mapped to HTTP statuses in one place.
- PostgreSQL errors are mapped by SQLSTATE and constraint name (`23505` → 409, `23514` / `23503` → 422), so a constraint violation becomes a readable message instead of a 500.
- Unknown errors answer 500 with a correlation id; the stack trace only goes to the logs.

## Consequences

- One error contract, documented in OpenAPI and tested by the HTTP e2e suite.
- No internal detail (SQL, stack trace) ever leaks to clients.
