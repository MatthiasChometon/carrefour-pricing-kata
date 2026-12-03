# Plan — answers to an automated review of the submission

Source: Matthias's request of 2026-12-03 ("ok fait tout ça"), after a strict automated review of the
back end and the SQL against `Instruction.md`.

## Decisions

- Three lots in parallel, each in its own worktree, branch, test database, ADR number and PR:
  - **Lot A, reporting** (`feat/report-attributed-revenue`, ADR 0027, migration 0016): attributed
    revenue, and the limits of the uplift.
  - **Lot C, small fixes** (`docs/buy-x-get-y-scope`, no ADR, no migration): buy X get Y scope written
    down, two tests on the injected clock; it carries this plan.
  - **Lot B, pricing rules** (`feat/pricing-rule-shadowing-and-history`, ADR 0028, migration 0017
    only if one is needed): warning when a rule is shadowed by a stronger one, change history of a rule.
- Released migrations 0001 to 0015 are never edited; new SQL goes in new migrations.
- The raw per-rule revenue stays (a line counts for each rule applied to it, ADR 0014); the attributed
  revenue is added next to it and adds up to the store revenue of discounted lines.
- Every implementer is reviewed by a separate picky reviewer before merge; CI green on GitHub before
  merge; nothing is pushed to GitLab.

## Steps

### Lot A — reporting

- [x] A1 Migration 0016: attributed revenue per rule (pro rata of each rule's discount on the line,
      exact split in cents), in the daily statistics, the effectiveness functions and the views
- [x] A2 API: `attributedRevenueCents` in effectiveness, top/flop and daily responses, sortable
- [x] A3 Uplift: no per-day average, since periods of unequal Paris length are already refused;
      its limits are in Swagger, the `rule_uplift` comment, the README and ADR 0027
- [x] A5 Front: attributed revenue shown on the reports page (table, top/flop), i18n en/fr
- [x] A7 Docs: ADR 0027, sql-optimisation (plan of the new SQL), debrief entry, README US2 section
- [ ] A8 Review LGTM, CI green, merged

### Lot B — pricing rules

- [ ] B1 Domain: which active rules shadow a rule (same rules as the quote conflict resolver,
      ADR 0013), with tests
- [ ] B2 API: shadowing warnings on rule detail and in the activate response; OpenAPI
- [ ] B3 API: `GET /pricing-rules/:id/history` from the audit log (who, when, what changed), paginated
- [ ] B4 Front: warning banner and history section on the rule detail page, i18n en/fr
- [ ] B5 Docs: ADR 0028, architecture, debrief, README US1 section
- [ ] B6 Review LGTM, CI green, merged (after lots C and A, regenerated OpenAPI and client)

### Lot C — small fixes

- [x] C1 Buy X get Y is evaluated per product line: written in ADR 0013 (amended note), Swagger of
      `POST /quotes`, the README and the glossary
- [x] C2 `quote.e2e.test.ts` and `pg-rule-report-reader.int.test.ts` use the injected test clock
- [ ] C3 Review LGTM, CI green, merged

### Close

- [ ] Z1 main green after the three merges, plan ticked, demo checked by hand
