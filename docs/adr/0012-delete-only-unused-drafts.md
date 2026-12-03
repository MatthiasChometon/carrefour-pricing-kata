# 0012 — Hard-delete only unused drafts, archive everything else

- Status: Accepted, amended by [0014](0014-one-row-per-applied-rule.md) (the guard reads `sale_line_applied_rule`) and by [0026](0026-report-reads-published-views.md) (since migration 0015 it reads the `report_rule_usage` view that `report` publishes)
- Date: 2026-12-02

## Context

A pricing rule goes through `draft → active → archived` (US1). Pricing managers also create rules by mistake: a typo in a name, a duplicate, a test. Keeping every such draft forever clutters the list, while deleting a rule that once priced a basket would break history:

- `sale_line.pricing_rule_id` records which rule produced each discount. The US2 reports (effectiveness, top/flop, uplift) read that link. A deleted rule would leave lines with no explanation, or force `on delete set null` and lose the attribution.
- The audit trail (`audit_log`, fed by a trigger) must still say who created and changed a rule that customers saw.

## Decision

- **`DELETE /pricing-rules/:id` hard-deletes a rule only when it is a draft that no sale line refers to.** It answers `204`.
- **Anything else answers `409 pricing_rule_not_deletable`** with a detail telling the client to archive the rule instead (`POST /pricing-rules/:id/archive`). An unknown id answers `404`.
- **The guard is part of the statement:** `delete from pricing_rule r where r.id = $1 and r.status = 'draft' and not exists (select 1 from sale_line s where s.pricing_rule_id = r.id)`. No read-then-delete race is possible: a rule activated or used in between is simply not deleted. The foreign key from `sale_line` (no cascade) is the last line of defence; a `23503` raised there is turned into the same `409`.
- **The deletion is audited like any other write:** it runs in a transaction that sets `oneprice.actor` to the JWT subject, so the trigger records who deleted the draft and its last state.
- Time windows go with the rule (`on delete cascade`): they are part of the aggregate.

### What an active rule may still change

Deleting is not the only way to rewrite history: patching what an active rule does would make past discounts point at a rule that no longer explains them. So the same principle (archive, then create) applies to patches:

- **A draft stays fully editable.**
- **An active rule only accepts `name`, `description`, `priority` and `validUntil`.** These change neither which lines the rule matches nor how much it takes off, and ending a rule early is a normal need. A new `validUntil` must stay after `validFrom` and after now (`422 validity_end_past`); an unchanged one is not checked again, so a rule already past its end can still be renamed.
- **Any other field whose value differs from the stored rule** (`kind` and its values, the target, the segment, `stackable`, `validFrom`, `timeWindows`) answers `409 pricing_rule_frozen`, with a detail saying to archive the rule and create a new one. The check compares values, not the fields sent: a client that sends back the whole rule it read with only the name edited gets `200`. The discount and the target are compared field by field, the windows as a set (order does not matter), dates by instant.
- **An archived rule accepts nothing** (`409 archived_rule_immutable`).

### Transitions are versioned too

- **`POST …/activate` and `POST …/archive` require the `version` the client read**, like a patch. A transition based on an older version answers `409 stale_version`, so a manager cannot activate a rule a colleague changed after they reviewed it. The guard is part of the `UPDATE … where version = $n and status = any(…)`.
- **Activating a rule whose `validUntil` is already past answers `422 pricing_rule_expired`**: it would be active without ever applying. Archiving an expired rule stays allowed.
- The checks run in this order: transition allowed by the lifecycle (`409 invalid_status_transition`), then version (`409 stale_version`), then expiry (`422 pricing_rule_expired`).

## Consequences

- History stays consistent: every discount in `sale_line` keeps pointing at an existing rule, and reports never meet a dangling id.
- Mistakes made in a draft can be cleaned up without polluting the list with archived junk.
- A draft is not supposed to price anything, so the "used by a sale" case only happens with imported or replayed sales. It is still covered by an integration test and an e2e test.
- Clients must offer two actions (delete a draft, archive the rest). The `409` detail tells them which one to use.
- Changing the discount of a running rule takes two steps (archive, create). In exchange, a rule id always means one discount, which is what the reports rely on.
- Clients send the version on transitions, as they already do on patches.
