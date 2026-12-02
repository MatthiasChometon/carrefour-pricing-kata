# Plan: explicit object-oriented DDD model (pricing-rule + quote)

Branch `refactor/ddd-object-model`. The HTTP API behaves exactly as before: the e2e suites are the
safety net. ADRs 0022 (domain model) and 0023 (published read models).

## Decisions

- `PricingRule` is an aggregate root class: private constructor, `create(id, input, now)`,
  `reconstitute(snapshot)` (no revalidation), `patch`, `activate`, `archive`, `delete`, readonly
  getters, `toSnapshot()`, `pullEvents()`.
- Identity comes from the repository (`nextId()`, the identity sequence) so that the aggregate and
  its `PricingRuleCreated` event know their id before the insert.
- The aggregate stamps `activatedAt` / `archivedAt` with the use case clock; the SQL `CASE` goes.
- The repository saves a snapshot under a version check (`save`, `add`, `delete`); the SQL guards
  (version, never rewrite an archived row, never delete a used or non-draft rule, FK race) stay as
  the last line of defence.
- Events are published by the use case after the commit, through a `DomainEventPublisher` port;
  the only adapter logs them (structured, pino). The audit trigger stays the audit trail.
- Value objects are immutable classes with a validating factory and `equals()`.
- quote: `Money` (integer cents, never negative), discount classes computing their own amount,
  `RuleConflictResolver` and `BasketPricer` domain services, a response mapper.
- quote reads the published read models of migration 0013 (`pricing_rule_offer`,
  `catalog_product`, `catalog_customer_segment`), still in one round trip.

## Steps

- [x] Shared: `DomainEvent`, `DomainEventPublisher` port, logging adapter; `requiredColumn` moved.
- [x] pricing-rule value objects (discount hierarchy, target, window(s), period, priority, texts).
- [x] pricing-rule aggregate, events, repository port, use cases.
- [x] pricing-rule infrastructure split (rows, mapper, windows, writes) on the new port.
- [x] pricing-rule application: domain constants and defaults, one base DTO, no cycle.
- [x] quote domain: Money, discounts, conflict resolver, basket pricer, use case.
- [x] Migration 0013 and quote infrastructure/application (row types, mapper, vocabulary).
- [x] Tests rewritten (domain unit, int), e2e unchanged and green.
- [x] OpenAPI and front client regenerated: diff reviewed.
- [x] Docs: architecture "Domain model (DDD)", ADR 0022/0023, debrief, ADR index.
- [x] Format, lint, typecheck, targeted tests, push, PR.
