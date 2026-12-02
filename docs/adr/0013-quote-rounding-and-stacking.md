# 0013 — Quote rounding and stacking

- Status: Accepted (supersedes the stacking part of [0006](0006-conflict-resolution-policy.md))
- Date: 2026-12-02

## Context

`POST /quotes` prices a basket with the rules in force. [ADR 0006](0006-conflict-resolution-policy.md) chose a priority-based policy, but left three things open once the engine was written:

- **Rounding.** A percentage of a price in cents rarely falls on a whole cent (10 % of 4.99 € is 49.9 cents). Floating point is not an option ([ADR 0005](0005-money-in-integer-cents.md)).
- **What a stacked rule applies to.** 0006 said stackable rules are "added on top of the winner". Adding two percentages on the base amount (10 % + 10 % = 20 %) can pass 100 % and then needs a clamp that hides which rule lost what.
- **Who leads.** 0006 picked a winner among non-stackable rules first, then added every stackable one. A low-priority non-stackable rule could then silently override the precedence the pricing manager gave a stackable one.

## Decision

All amounts are integer cents. For one line of `quantity` units at `unitPriceCents`:

**Discount of one rule**, on an amount still to pay `left`, never more than `left`:

| Kind           | Discount                                                                        |
| -------------- | ------------------------------------------------------------------------------- |
| `percentage`   | `left × basisPoints / 10 000`, **rounded half up** to the cent (1 % = 100 bp)   |
| `fixed_amount` | `amountOffCents × quantity` (the amount is **per unit**), capped at `left`      |
| `buy_x_get_y`  | `floor(quantity / (X + Y)) × Y` free units × `unitPriceCents`, capped at `left` |

The percentage is computed with `BigInt`, so `cents × basis points` stays exact beyond 2^53. Half up is the rule a customer checks by hand; amounts are never negative, so "half up" and "half away from zero" agree.

**Conflict resolution:**

1. Each candidate's discount is computed on the **whole line**. A candidate that takes nothing off this line (buy 2 get 1 on 2 units) is **not a contender**.
2. The contenders are ranked: **priority** descending, then **discount** descending, then **id** ascending (deterministic).
3. A **non-stackable leader applies alone.**
4. A **stackable leader** applies with every other **stackable** contender, in rank order, **each on the amount the previous ones left**. Non-stackable contenders are ignored. A rule that finds nothing left is not listed.
5. Since each discount is capped at what is left, a line is **never negative** and no final clamp is needed.

The response lists the applied rules in application order with what each one took, so their sum is the line discount.

## Worked examples

A line of 4 units at 2.50 € (base 10.00 € = 1000 cents):

| Candidates (id, priority, stackable, discount)                 | Applied                                               | Line total |
| -------------------------------------------------------------- | ----------------------------------------------------- | ---------- |
| #1 (100, no, 50 %), #2 (200, no, 10 %)                         | #2: 100 (priority beats size)                         | 9.00 €     |
| #1 (100, no, 10 % = 100), #2 (100, no, 0.30 €/unit = 120)      | #2: 120 (same priority, bigger discount)              | 8.80 €     |
| #1 (300, no, 20 %), #2 (200, yes, 10 %)                        | #1: 200 (non-stackable leader alone)                  | 8.00 €     |
| #1 (200, yes, 10 %), #2 (100, yes, 10 %)                       | #1: 100, then #2: 10 % of 900 = 90                    | 8.10 €     |
| #1 (300, yes, 10 %), #2 (200, no, 50 %), #3 (100, yes, 0.30 €) | #1: 100, #3: 120 (#2 ignored)                         | 7.80 €     |
| #1 (200, yes, 3.00 €/unit), #2 (100, yes, 10 %)                | #1: 1000 (capped), #2 takes nothing and is not listed | 0.00 €     |
| #1 (300, no, buy 4 get 1), #2 (100, yes, 10 %)                 | #2: 100 (#1 gives nothing on 4 units)                 | 9.00 €     |
| #1 (100, no, buy 1 get 1 = 500), #2 (100, no, 40 % = 400)      | #1: 500                                               | 5.00 €     |

Rounding: 33.33 % of 1.00 € is 33.33 → **33** cents; of 2.00 € it is 66.66 → **67**; 15 % of 0.10 € is 1.5 → **2**; 50 % of 1 cent is 0.5 → **1**; 49.99 % of 1 cent is 0.4999 → **0**.

## Alternatives considered

- _Percentages on the base amount, then a clamp_: the sum of the parts would not match the clamped total, and the response could not say what each rule really took.
- _Banker's rounding (half to even)_: fairer over millions of lines, but surprising on a receipt, and the gap is at most one cent per rule.
- _Non-stackable winner first, then every stackable rule_ (0006): lets a low-priority rule cancel the order a manager chose. Ranking every contender once keeps one rule: the highest priority decides.

## Consequences

- One table of unit tests (`quote/domain/resolve-applied-rules.test.ts`) and one of discount amounts (`discount-amount.test.ts`) pin the policy.
- The order of stacked rules matters (a fixed amount before a percentage takes more off than after); it follows the ranking the manager controls with `priority`.
- Changing the policy again means a new ADR and a change to those two tables.
