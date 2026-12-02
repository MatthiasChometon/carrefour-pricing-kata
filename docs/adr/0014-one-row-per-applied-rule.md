# 0014 — One row per rule applied to a sale line

- Status: Accepted (amends the guard of [0012](0012-delete-only-unused-drafts.md))
- Date: 2026-12-02

## Context

Since [ADR 0013](0013-quote-rounding-and-stacking.md) the engine may apply **several** stackable rules to one line, each taking its own amount off what the previous ones left. `sale_line` was designed before that: it stores one `pricing_rule_id` and one `discount_cents`.

The US2 reports must say, per rule, how many lines it discounted and **how much it took off**. With a single column, a stacked line would credit its whole discount to one rule and hide the others. The delete guard of ADR 0012 ("never sold") also reads that column.

## Decision

- **Migration `0008` adds `sale_line_applied_rule (sale_line_id, pricing_rule_id, rank, discount_cents)`**: one row per applied rule, `rank` 1 for the rule applied first, `discount_cents` what that rule took (`> 0`: a rule that takes nothing is not applied, ADR 0013). Primary key `(sale_line_id, pricing_rule_id)` (a rule applies at most once to a line), `unique (sale_line_id, rank)` (one order), foreign keys to the line (`on delete cascade`: the rows are part of the line) and to the rule (no cascade: ADR 0012 keeps used rules).
- **`sale_line.discount_cents` stays** as the line total, the sum of the rows. `line_total_cents` and its check keep working, and receipt-level queries never need the new table. The sum is enforced by `DEFERRABLE INITIALLY DEFERRED` constraint triggers (`check_sale_line_applied_discount`, constraint name `sale_line_applied_discount_ck`, SQLSTATE `23514`): checked at commit, once a line and its applied rules are all written, whatever the insert order. Lines without discount are skipped at insert, so a bulk load pays one check per discounted line and per applied rule.
- **The check is a row-level constraint trigger, on purpose.** Only constraint triggers can be deferred to the commit, and PostgreSQL only allows them `for each row`: a statement-level trigger runs at the end of its statement, but a line and its applied rules are written by separate statements (the line first, for its id), so it would see a line without its rules. Each queued event costs, at commit, one primary-key read of the line and one index read of its applied rules (`sale_line_applied_rule_pk`, a handful of rows): a receipt of 20 lines with 4 discounted ones pays about 10 lookups, invisible next to the inserts. A line deleted with its rules (`on delete cascade`) is found missing and skipped; deleting one applied rule of a line that keeps its discount is rejected at commit (`schema-constraints.int.test.ts › discount, sum of the applied rules`).
- **Bulk import path.** Row-by-row events would queue 700,000 checks for the seed. `db/seed/0005_sale_lines.sql` therefore disables `sale_line_applied_discount_insert_trg` and `sale_line_applied_discount_rule_trg`, inserts every line and applied rule, verifies every line at once with one grouped query (raising `check_violation` on the first mismatch), then enables them again: all in the single transaction the seed runner opens per file, so no other session ever writes while the triggers are off, and a failure rolls the switch back. A production import would follow the same path.
- **`sale_line.pricing_rule_id` is dropped in the same migration**, after a backfill (`rank` 1, the whole line discount). Nothing is in production: keeping a column that is wrong for stacked lines would only invite reports to read it.
- The index `sale_line_applied_rule_rule_idx (pricing_rule_id, sale_line_id) include (discount_cents)` serves the per-rule reports and the delete guard, which now reads `not exists (select 1 from sale_line_applied_rule a where a.pricing_rule_id = r.id)`. The foreign key from the new table remains its last line of defence (`23503` → `409`).

### In production: expand, migrate, contract

With live writers, dropping a column the running code still writes breaks every deployment window. The same change would ship in four releases:

1. **Expand** — create the table and its index (the index with `create index concurrently`, in a non-transactional migration). Deploy code that writes **both** the column (first rule) and the new rows, in the same transaction.
2. **Backfill** — copy the historical lines in batches of a few thousand ids (`where id between $1 and $2 and pricing_rule_id is not null`, `on conflict do nothing`), so that no long transaction holds locks or bloats the WAL. Compare counts and sums per rule between the two shapes.
3. **Switch reads** — deploy reports and the delete guard reading the new table; keep writing both, so a rollback is safe.
4. **Contract** — once no running version reads the column, stop writing it, then drop it (`alter table … drop column` only takes a brief `access exclusive` lock; set a `lock_timeout` and retry).

## Alternatives considered

- _Keep `pricing_rule_id` as "main rule"_: reports would still need the new table for stacked lines, and two sources of truth for the same fact drift apart.
- _An array or `jsonb` of applied rules on `sale_line`_: no foreign key, so ADR 0012 could not rely on the database, and per-rule aggregates would unnest every line.
- _Recompute the applied rules from the rule definitions at report time_: rules change and get archived; the receipt must record what was applied then.

## Consequences

- Reports attribute each rule its own discount; a stacked line counts as a line, its units and its revenue for **each** rule applied to it (the per-rule figures do not add up to the store revenue, which the reports document).
- A sale line now takes one row per rule; about 18 % of the seeded lines have one, 0.4 % have two.
- The seed prices lines like the engine (ADR 0013) and writes the rows; the "never sold" guard, its tests and builders use the new table.
