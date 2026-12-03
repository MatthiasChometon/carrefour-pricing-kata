# 0028 — Rule shadowing and history, read by pricing-rule

- Status: Accepted
- Date: 2026-12-03

## Context

A pricing manager can activate a rule that is in force and still never applies: an active rule of higher priority, on the same products and customers, wins every line first. Nothing told them. Nor could they see who changed a rule, and what, although every write is already in `audit_log` (migrations 0005 and 0007).

Two questions came with the features:

- **Whose rules decide?** Which rule wins a line is decided by `quote` (`RuleConflictResolver`, [ADR 0013](0013-quote-rounding-and-stacking.md)). The warning belongs on the rule, in `pricing-rule`. But `quote` already imports `pricing-rule/public.ts` (`offerInForceAt`), so `pricing-rule` importing `quote` would be a cycle, and a slice never imports another one's internals ([ADR 0021](0021-slice-public-entry-points.md)). Copying the ranking into `pricing-rule` would leave two rankings of one policy.
- **Who owns the audit trail?** `audit_log` is written only by the triggers of `pricing_rule` and `pricing_rule_time_window`, both tables of `pricing-rule`. No other slice reads or writes it.

## Decision

**The ranking of ADR 0013 moves to `pricing-rule`, the one way the dependency already goes.** `pricing-rule/domain/ranking/` holds it once: `resolveLine` (contenders with a positive amount, by priority, then amount, then id; each non-stackable rule alone and the stackable chain as outcomes; the outcome of the highest leader priority, then the larger amount, then the lower leader id), `percentageOfCents` (half-up basis points) and `freeUnitsOf`. A domain-only entry point, `pricing-rule/domain/public.ts`, publishes them and re-exports nothing else, no infrastructure and no framework; `pricing-rule/public.ts` re-exports it for application code. `quote`'s `RuleConflictResolver`, `Money.percentage` and buy-X-get-Y discount import that file, and shadowing calls the ranking from inside its slice. It is the only file of another slice a domain may import: the ESLint domain allow-list admits exactly `pricing-rule/domain/public.ts`, not any `<slice>/public.ts` (amending ADR 0021), so a domain import of `auth/public.ts` or `pricing-rule/public.ts` is still an error. `quote`'s own tables pass with their assertions unchanged.

**Shadowing is a pure function of the `pricing-rule` domain** (`domain/shadowing/shadowing-of.ts`), which reads the outcome of that ranking without a basket:

- **Who can meet the rule.** An active rule, other than the rule itself, that can be a candidate for one same line from now on, as `POST /quotes` picks candidates: a shared product (same category, and one of them targets the whole category or both target the same product), a customer both are open to (no segment means every customer), and an instant both are in force at, their Paris time windows included, exactly, across midnight and the changes of time (a validity of 16 days or more holds every weekly slot whole twice, so only then is the meeting taken for granted).
- **Who can beat it**, from the ranking of ADR 0013: a rule of lower priority never does. A non-stackable rule is beaten by any rule of higher priority, alone or leading the stackable chain, and may be by one of the same priority (larger discount, then lower id). A stackable rule sits in the chain: a non-stackable rule of the same or higher priority beats it, and a stackable rule when `resolveLine`, run on a witness line (one unit of the cheapest product they share, or X+Y units for a buy-X-get-Y subject), does not apply the subject next to it: the rival leaves it nothing, or its share rounds to 0 cent. Single rivals only: several stackable rules that leave it nothing only together (two fixed amounts) are not listed.
- **"Fully shadowed" is only claimed when it is certain.** A rule is reported beaten `everywhere` only by one rule of strictly higher priority that covers it on every product, customer, day and hour it can still apply to, and takes something off every such line (all of it, if both stack). A tie of priority depends on the amounts of the basket; a rule covered only by the union of several others is not detected. So `fullyShadowed: true` means it will never apply while the active rules and the catalogue stay as they are (a third stackable rule can lift a stackable subject's chain above its rival, a cheaper product can round a percentage to 0); `false` proves nothing, and the list says "may".
- **The candidates come in one query**, `SHADOWING_SCENE_QUERY`: the rule, `union all` the active rules that target its category or one of its products, with the cheapest base price each targets, read from `catalog_product` ([ADR 0023](0023-published-read-models.md)). The rivals are read through a BitmapOr of the partial indexes `pricing_rule_active_category_idx` and `pricing_rule_active_product_idx` (plans in [sql-optimisation.md](../sql-optimisation.md)). One round trip whatever the number of rivals, checked by `pg-shadowing-scene-finder.int.test.ts`.
- **It is returned, never enforced.** `GET /pricing-rules/:id` and `POST /pricing-rules/:id/activate` return `shadowing: { fullyShadowed, shadowedBy[] }`, each rival with its priority, whether it stacks, why it wins (`higher_priority` or `same_priority`) and whether it does `everywhere`. Activation is never refused. The warning is read before the activation is written, so a failed read leaves the rule a draft and a retry activates it, rather than a committed activation answering 5xx. An archived rule, or one whose validity has ended, is shadowed by nothing.

Pricing a basket stays in `quote`; only the ranking moved, and it does not go to `shared`, which holds no business code. `shadowing-of.test.ts` has one row per case (product or category target, one segment or all, stackable or not, rounding to 0, validity and windows across midnight and the DST change), and `shadowing.e2e.test.ts` checks the warnings of a few scenarios against the rules `POST /quotes` actually applies.

**History is read from `audit_log` by `pricing-rule`, its owner**, with no view: `GET /pricing-rules/:id/history?page&pageSize`.

- **One query** (`RULE_HISTORY_QUERY`) reads the rows of the rule and of its time windows (both keyed by the rule id, migration 0007) through `audit_log_row_idx`, newest first (`occurred_at`, then `id`), paged like the rule list (`page` from 1, `pageSize` 20 by default, at most 100).
- **Each entry** gives `at`, `actor` (the user id from the JWT, or `seed`; `null` when none was named), `action` (`created`, `updated`, `deleted`), `subject` (`rule` or `time_window`) and `changes`: each field whose value differs between `before` and `after`, with its API name and both values. The columns the store sets (`id`, `version`, `created_at`, `updated_at`, `activated_at`, `archived_at`, and `pricing_rule_id` of a window) are left out, as the rule shows only what a manager writes. A write that changed none of the shown fields is still listed, with no change.
- **A deleted draft keeps its history**: the audit rows stay after the delete, so its history is still served. `404` only when the rule does not exist and never did (no audit row).
- **Same roles as reading a rule**: pricing manager and data analyst.

**The back-office** shows both on the rule page: a warning above the rule, listing and linking the rules that can beat it ("This rule will never apply" or "Other active rules may apply instead of this one"), shown again after an activation since the page reloads; and a "History" section, newest first, dates in Paris time, paged with `?historyPage=`. The history is an ordered list rather than a table: a four-column table would scroll sideways at 360 px.

## Consequences

- A pricing manager sees at activation, and on every visit, when a rule is beaten everywhere or may be. The warning can say "may" for a rule that, in practice, always wins: it never claims more than it can prove.
- The ranking of ADR 0013 is written once, in `pricing-rule/domain/ranking/`, and `quote` prices with it: a change to it changes both the quotes and the warnings. What shadowing adds on top (who meets whom, who covers whom everywhere) is its own and is pinned by `shadowing-of.test.ts`.
- `quote`'s domain now depends on `pricing-rule/domain/public.ts`, pure domain code; a second domain-only entry point would be a visible change to the ESLint config.
- The history reads the trail the triggers already write: no new table, no migration, no write path to keep in step. What it shows is what the database recorded, actor included, even for a change made outside the API.
- If another slice ever needs the trail, `pricing-rule` will publish a view of it, as for its other tables ([ADR 0026](0026-report-reads-published-views.md)).
