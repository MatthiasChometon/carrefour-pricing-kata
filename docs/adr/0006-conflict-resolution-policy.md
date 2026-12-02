# 0006 — Pricing rule conflict resolution policy

- Status: Partially superseded by [0013](0013-quote-rounding-and-stacking.md) (stacking and rounding); candidate selection still holds
- Date: 2026-12-02

## Context

A product can be targeted by several active rules at once: a rule on the product, another on its category, a loyalty-only rule, a happy hour. The kata lists "conflict resolution" as a business bonus. The outcome must be predictable for the pricing manager and explainable to a customer.

## Decision

For each basket line:

1. **Candidates** are selected in SQL: active, targeting the product or its category, matching the segment (or open to everyone), valid at the instant, and inside one of the rule's time windows (Europe/Paris) when it has any.
2. Each candidate's discount is computed independently on the line.
3. Among **non-stackable** candidates exactly one wins: highest `priority`, then the **biggest discount for the customer**, then the lowest `id` (stable, deterministic tie-break).
4. Every **stackable** candidate is added on top of the winner, by priority (or applies alone when there is no non-stackable candidate).
5. The total discount is **clamped** to the line amount: a price is never negative.

The quote returns every applied rule in application order, so the result is explainable.

## Alternatives considered

- _Always the best discount for the customer_: simple, but the pricing manager loses control — a strategic rule could never take precedence.
- _Most specific target wins (product over category)_: implicit and surprising; priority makes the intent explicit, and a manager can still give product rules a higher priority.
- _Apply every matching rule_: uncontrolled margin loss; stacking is opt-in instead.

## Consequences

- Deterministic results, covered by a table-driven unit test (one row per scenario).
- The manager controls precedence with one integer and one flag.
