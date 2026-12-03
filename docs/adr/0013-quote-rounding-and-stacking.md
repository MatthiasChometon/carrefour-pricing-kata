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

**Conflict resolution** compares **outcomes**, not single rules:

1. Each candidate's discount is computed on the **whole line**. A candidate that takes nothing off this line (buy 2 get 1 on 2 units) is **not a contender**.
2. The contenders are ranked: **priority** descending, then **discount** descending, then **id** ascending. The first of an outcome in that order is its **leader**.
3. The **outcomes** are: each **non-stackable** contender **alone**, and the **chain of every stackable** contender in rank order, **each on the amount the previous ones left** (a rule that finds nothing left is not listed).
4. The chosen outcome is the one whose **leader has the highest priority**, then the one with the **largest total discount** for the line, then the one whose **leader has the lowest id** (deterministic).
5. Since each discount is capped at what is left, a line is **never negative** and no final clamp is needed.

**Priority is the manager's explicit override:** an outcome led by a higher priority wins **even when it gives the customer less** (a 1-cent stackable rule at 300 beats 50 % at 299). At equal priority the customer gets the best outcome: a 10 % + 10 % stackable chain beats a 15 % non-stackable rule.

**Best for the customer applies between outcomes, not inside the chain.** Inside the chain the order is the **rank order** (priority, then the discount of each rule alone on the whole line, then id), not the order that would maximise the total. The chain can therefore leave a few cents on the table: with 0.30 €/unit (120 alone) and 10 % (100 alone) at the same priority, the fixed amount ranks first and takes 120, then 10 % of 880 takes 88, so 208; the reverse order would take 100 + 120 = 220. The rank order is kept because the manager can predict and control it with `priority`; searching every order would be factorial in the number of stackable rules and harder to explain.

The response lists the applied rules in application order with what each one took, so their sum is the line discount.

## Worked examples

A line of 4 units at 2.50 € (base 10.00 € = 1000 cents). The table is a subset of the 17 cases of `quote/domain/pricing/rule-conflict-resolver.test.ts`:

| Candidates (id, priority, stackable, discount)                 | Outcome chosen                                                    | Line total |
| -------------------------------------------------------------- | ----------------------------------------------------------------- | ---------- |
| #1 (100, no, 50 %), #2 (200, no, 10 %)                         | #2: 100 (priority beats size)                                     | 9.00 €     |
| #1 (100, no, 10 % = 100), #2 (100, no, 0.30 €/unit = 120)      | #2: 120 (same priority, bigger discount)                          | 8.80 €     |
| #1 (300, no, 20 %), #2 (200, yes, 10 %)                        | #1: 200 (its priority beats the chain led at 200)                 | 8.00 €     |
| #1 (200, yes, 10 %), #2 (100, yes, 10 %)                       | chain: #1: 100, then #2: 10 % of 900 = 90                         | 8.10 €     |
| #1 (300, yes, 10 %), #2 (200, no, 50 %), #3 (100, yes, 0.30 €) | chain led at 300: #1: 100, #3: 120 (#2 left out)                  | 7.80 €     |
| #1 (100, yes, 10 %), #2 (100, yes, 0.30 €/unit)                | chain in rank order: #2: 120, then #1: 10 % of 880 = 88 (not 220) | 7.92 €     |
| #1 (100, yes, 10 %), #2 (50, yes, 10 %), #3 (100, no, 15 %)    | chain: #1: 100, #2: 90 = 190 beats #3 alone = 150 (equal leads)   | 8.10 €     |
| #1 (100, yes, 10 %), #2 (50, yes, 10 %), #3 (100, no, 25 %)    | #3: 250 beats the chain = 190                                     | 7.50 €     |
| #1 (100, no, 19 %), #2 (100, yes, 10 %), #3 (50, yes, 10 %)    | #1: 190 (equal lead and total: lowest leader id)                  | 8.10 €     |
| #1 (300, yes, 0.1 % = 1 cent), #2 (299, no, 50 %)              | chain: #1: 1 (priority is the override)                           | 9.99 €     |
| #1 (200, yes, 3.00 €/unit), #2 (100, yes, 10 %)                | chain: #1: 1000 (capped), #2 takes nothing and is not listed      | 0.00 €     |
| #1 (300, no, buy 4 get 1), #2 (100, yes, 10 %)                 | #2: 100 (#1 gives nothing on 4 units)                             | 9.00 €     |
| #1 (100, no, buy 1 get 1 = 500), #2 (100, no, 40 % = 400)      | #1: 500                                                           | 5.00 €     |

Rounding: 33.33 % of 1.00 € is 33.33 → **33** cents; of 2.00 € it is 66.66 → **67**; 15 % of 0.10 € is 1.5 → **2**; 50 % of 1 cent is 0.5 → **1**; 49.99 % of 1 cent is 0.4999 → **0**.

## Alternatives considered

- _Percentages on the base amount, then a clamp_: the sum of the parts would not match the clamped total, and the response could not say what each rule really took.
- _Banker's rounding (half to even)_: fairer over millions of lines, but surprising on a receipt, and the gap is at most one cent per rule.
- _Non-stackable winner first, then every stackable rule_ (0006): lets a low-priority rule cancel the order a manager chose.
- _Rank single rules and let the first one decide stackable or not_: at equal priority a 15 % non-stackable rule could beat a 10 % + 10 % chain on its own size, so the customer would not get the best of two outcomes the manager ranked the same.
- _Always the best total for the customer_: the manager would lose the override priority gives.

## Consequences

- One table of unit tests (`quote/domain/pricing/rule-conflict-resolver.test.ts`) and one of discount amounts (`quote/domain/discount/quote-discount.test.ts`) pin the policy.
- The order of stacked rules matters: a fixed amount before a percentage takes **less** off than after (208 instead of 220 cents above). It follows the ranking the manager controls with `priority`, not the best order for the customer.
- Changing the policy again means a new ADR and a change to those two tables.

## Clarification (2026-12-03)

This note writes down a behaviour the engine has had since this record was accepted. It changes no decision: the Decision above already prices one line of `quantity` units and computes each discount on the whole line; this note only makes the consequence for category rules explicit.

**Every rule is evaluated per line, buy X get Y included.** `BasketPricer` prices each line with the candidates of its product, and the API accepts one line per product. A category rule "buy 2 get 1" on drinks therefore gives a free unit for 3 bottles of the same juice, but nothing for 2 juices and 1 soda: the formula above counts `quantity`, the units of one line. This is deliberate:

- **Attribution per line.** Each applied rule says what it took from one line, so the line totals add up to the basket and a sale line records its own rules ([ADR 0014](0014-one-row-per-applied-rule.md)).
- **The simplest predictable rule.** A customer checks it on one line of the receipt, and the conflict resolution above stays local to a line.
- **What a basket-level variant would need.** Pooling the units of every line the rule targets, choosing which units are free (usually the cheapest), spreading that discount back over the lines in whole cents, and resolving conflicts across lines, since a unit could be claimed both by the pooled rule and by a rule of its own line. That is a new policy, hence a new record.

`quote/domain/quote-basket.use-case.test.ts` pins it: a category "buy 2 get 1" on 2 juices and 1 soda takes nothing.
