# Plan: docs and global coherence

Goal: a reviewer reads the README top-down for five minutes and finds the approach, every
requirement of `Instruction.md` and where it lives, and nothing stale.

## Decisions

- The back's Supertest + SQL suite is renamed `test:integration` (`test:e2e` read like Playwright).
- One seed figure, stated in `docs/data-model.md#seed`; the other pages link to it.
- Report owns `sale_line_applied_rule`: pricing-rule's delete guard reads a report-published view
  (`report_rule_usage`, migration 0015) instead of the table.
- Back remarks of the manual test: a non-JSON body gets 415, a `__proto__` member gets 400;
  HSTS over plain HTTP and the version-only PATCH (already a no-op) are documented, not changed.
- Front remarks: per-rule tab title, a field error disappears once the field changes. The
  simulator keeps sending a segment: without one the API prices for `standard`, so it is the same
  quote (documented, not built).
- The demo and the load stack get their own compose project names, so their seed never wipes the
  development database.
- CI `containers` timeout stays at 20 minutes: the slow run spent 16 minutes in
  `pnpm/action-setup` (a download stall), not in the stack; a longer timeout would hide it.
- Error codes and the `/reports/rules` vs `/pricing-rules` paths are part of the API contract:
  documented, not renamed.

## Steps

- [x] Rename the back test script (package.json files, GitHub and GitLab CI, docs)
- [x] Demo and load compose project names
- [x] Back: 415 and `__proto__`
- [x] Migration 0015 and the delete guard
- [x] Front: rule title, field errors cleared on change
- [x] README restructure, `docs/operations.md`
- [x] Architecture, ADR hygiene, glossary
- [x] Debrief, acceptance criteria, testing, data model, performance, manual test report
- [x] `docs/plans/kata-pricing.md` neutral and ticked
- [x] Checks: format, lint, typecheck, unit, full back integration suite, OpenAPI and client
      unchanged, link check, acceptance-criteria test list
- [ ] PR and green CI
