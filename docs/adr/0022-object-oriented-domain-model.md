# 0022 — An object-oriented domain model, events published after the commit

- Status: Accepted
- Date: 2026-12-02

## Context

The `pricing-rule` and `quote` domains were written as functions over plain records: `definePricingRule`, `patchPricingRule`, `discountAmount`, `resolveAppliedRules`. They were correct and well tested, but the model was implicit:

- Nothing stopped a use case from building a `PricingRule` record by hand, or from writing one the lifecycle forbids: the rules lived in free functions that a caller had to remember to call.
- Some decisions sat in SQL only: the repository decided which status change was legal by its `where` clause, and the use case guessed afterwards why a write had touched no row.
- Amounts were bare `number`s of cents; a negative or fractional amount was a bug waiting for a test.
- Nothing told the rest of the system that a rule had changed, except the `audit_log` trigger.

## Decision

- **An aggregate root.** `PricingRule` is a class with a private constructor. `create(id, input, now)` checks a new definition; `reconstitute(snapshot)` rebuilds a stored rule without checking it again (the table constraints hold the rules). It changes only through `patch`, `activate`, `archive` and `delete`, exposes read-only getters, and gives its state back with `toSnapshot()`.
- **Value objects.** `RuleName`, `RuleDescription`, `Discount` (one subclass per kind), `RuleTarget`, `ValidityPeriod`, `TimeWindow`, `WeeklySchedule`, `Priority` and the `PricingRuleDefinition` that groups them are immutable classes with a private constructor, a validating factory (`of`), a `restore` for stored data, and `equals()` (the definition has no `equals`: `changedFieldsOf` compares it part by part with the `equals` of each part). No `Date` or list is shared: `ValidityPeriod` keeps epoch milliseconds and hands out new `Date`s, `WeeklySchedule` freezes its windows, `toSnapshot()` copies everything. In `quote`, `Money`, `BasketLine` and each `QuoteDiscount` subclass have a private constructor and a validating `of` (a non-negative whole number of cents, a quantity of at least 1, a percentage in [1, 10 000] basis points, quantities of at least 1); they are compared by value only where a test needs it. Defaults (priority 0, not stackable, no window) live in the domain (`PRICING_RULE_DEFAULTS`), and the DTOs read them for OpenAPI.
- **Domain services** where no entity owns the behaviour: `RuleConflictResolver` picks the applied rules of a line, `BasketPricer` prices a basket. Each `QuoteDiscount` subclass computes its own amount in `Money`. The results are identical to the cent: the conflict table and the rounding table of [ADR 0013](0013-quote-rounding-and-stacking.md) pass unchanged (now `rule-conflict-resolver.test.ts` and `quote-discount.test.ts`).
- **The aggregate decides; SQL is the last line of defence.** The aggregate owns the lifecycle and the frozen fields of an active rule: it decides each transition. The instants are not its call: the store stamps `activated_at` and `archived_at` with `now()` in the `UPDATE` that changes the status, so they equal the `updated_at` and the audit `occurred_at` of that transaction (the contract of migration 0010), and the aggregate gets them back from the row `save` returns. `createdAt` and `updatedAt` are likewise undefined until the rule is stored. A patch that changes nothing (every field equal to the stored one) writes nothing: no new version, no audit row, no event. The repository port is `nextId`, `findById`, `list`, `add`, `save`, `delete`: it reconstitutes on read and writes `toSnapshot()` on write. `save` and `delete` are guarded by the version the rule was read at. The client sends no version to `DELETE`, so a delete never answers `stale_version`: when the guarded delete removes nothing, the use case reads the rule again and lets the aggregate decide again (gone: `404 not_found`; no longer a draft, or a draft a sale refers to: `409 pricing_rule_not_deletable`; a draft changed in between: tried again at its new version, at most twice in all). The SQL guards stay (version, never rewrite an archived row, delete only an unused draft, `check` constraints, the `23503` race with a sale line): they no longer decide, they refuse a write that raced with another one.
- **Identity from the repository.** `nextId()` reads the identity sequence, and the insert uses `overriding system value`, so the aggregate and its `PricingRuleCreated` event know their id before the insert. A refused definition can leave a gap in the sequence, which is harmless.
- **Domain events, in process, after the commit.** The aggregate records `PricingRuleCreated`, `PricingRuleUpdated` (with the fields that really changed), `PricingRuleActivated`, `PricingRuleArchived` and `PricingRuleDeleted`. The use case publishes `pullEvents()` through the `DomainEventPublisher` port once the repository has committed, so a rolled-back change is never announced. The only adapter, `LoggingDomainEventPublisher`, writes one structured pino line per event.

## Rejected options

- **Keep functions over records.** Cheaper, but the invariants stay a convention; a class with a private constructor makes the illegal state unrepresentable outside the domain.
- **A message broker or a transactional outbox.** Nothing outside the API reacts to a rule change today; an outbox table and a relay would be infrastructure without a consumer. The port leaves room for it: an outbox adapter would write the events in the same transaction.
- **Events as the audit trail.** The `audit_row_change()` trigger already records every row change with the actor, including changes made outside the API (a migration, a manual fix). It stays the audit trail; events are for reacting, not for proving.
- **Drop the SQL guards now that the aggregate decides.** Two requests can read the same version; only the database sees both writes.

## Consequences

- Business rules are found in one place per concept, and unit-tested without a database: the aggregate, its value objects and the two quote services.
- The instants stay on the database clock, one per transaction, as before. Unit tests see them `undefined` until a store stamps them; the in-memory repository stamps them with the test clock.
- One intended observable change: a no-op `PATCH` (every field equal to the stored one) is now idempotent. It keeps the version and `updatedAt`, writes no row and so no audit row, and records no event, where it used to bump the version. Every other request and answer of the HTTP API is unchanged, including the order of the checks on a patch: an active rule refuses a change of a frozen field with `409 pricing_rule_frozen` before the new value is checked.
- The repository is split by concern (`rows/`, `writes/`, `listing/`), and an in-memory repository in `testing/` applies the same guards so that use-case tests cover races.
- Reading a rule no longer revalidates it: a rule that breaks a newer invariant still loads, and the next change has to fix it.
