# 0007 — Plain SQL migrations with a small runner

- Status: Accepted
- Date: 2026-12-02

## Context

The kata asks for SQL setup scripts and lists migrations as a bonus. Without an ORM the schema is written in SQL anyway; migration libraries add a DSL or a JavaScript wrapper around that SQL.

## Decision

- Migrations are ordered plain SQL files, `back/db/migrations/NNNN_<name>.sql`, readable and runnable with `psql`.
- A small runner (`back/shared/infrastructure/database/`) applies pending files, each in its own transaction, records them in `schema_migrations` with a SHA-256 checksum, refuses to run if an applied file was edited, and holds a PostgreSQL **advisory lock** so two instances never migrate concurrently.
- The seed (`back/db/seed/`) is separate from migrations and deterministic (`setseed`, fixed dates), so reports and `EXPLAIN` outputs are reproducible.

## Consequences

- The schema history is plain SQL a DBA can review.
- No down migrations: a mistake is fixed by a new forward migration, the usual production practice.
- The runner is a small piece of code to maintain, covered by integration tests.
