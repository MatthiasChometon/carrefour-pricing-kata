# 0005 — Money in integer cents

- Status: Accepted
- Date: 2026-12-02
- See also: [0013](0013-quote-rounding-and-stacking.md) fixes how a quote rounds a percentage (half up, in basis points, with `BigInt`).

## Context

Prices and discounts are computed, summed and compared. Binary floating point cannot represent 0.10 exactly; PostgreSQL `numeric` is exact but comes back as a string from `pg` and is slower.

## Decision

- Every amount is an **integer number of cents**: `integer` columns in PostgreSQL, `number` (safe integer) in TypeScript, a `…Cents` suffix in names and in the API.
- Percentages are `numeric(5,2)` in the database (for example 33.33) and are applied once per rule with **half-up rounding** to the cent.
- Formatting (`12,34 €`) happens only at the UI edge with `Intl.NumberFormat`.

## Consequences

- Sums are exact; tests compare integers.
- A discount can never exceed the line amount: enforced by the engine (clamp) and by `CHECK (line_total_cents >= 0)` on sale lines.
- Clients divide by 100 to display; the field names make it explicit.
