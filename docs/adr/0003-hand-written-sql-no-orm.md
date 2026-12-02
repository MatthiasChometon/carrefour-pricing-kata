# 0003 — Hand-written SQL with `pg`, no ORM, no query builder

- Status: Accepted
- Date: 2026-12-02

## Context

The kata requires PostgreSQL "with complex SQL queries written by hand (no ORM)" and an explanation of the optimisations. The evaluators want to see SQL skills: joins, window functions, CTEs, views, indexes, constraints.

## Decision

- Use the **`pg` (node-postgres)** driver with a connection pool. No ORM (Prisma, TypeORM, Drizzle…) and no query builder (Knex, Kysely), which would hide the SQL being graded.
- **Only parameterised queries** (`$1, $2…`), never string concatenation of values. The few dynamic parts (sort column, filters) are picked from allow-lists.
- Each repository maps rows to domain entities in a dedicated, tested mapper; the database speaks `snake_case`, the domain `camelCase`.
- Business invariants are enforced **twice**: in the domain (clear messages, fast feedback) and by named constraints in the database (the last line of defence, whatever the client).

## Consequences

- Full control of every query plan; `EXPLAIN ANALYZE` results are documented in `docs/sql-optimisation.md`.
- More code than with an ORM (mappers, explicit transactions); mitigated by repository integration tests against a real PostgreSQL.
- SQL and TypeScript types are not generated from each other; integration tests catch drift.
