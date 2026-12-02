# Plan: shared holds technical code only

Rule: a slice never imports another slice except through its public entry point (`<slice>/public.ts`,
or `<slice>/testing/public.ts` from tests); every slice may import `shared`; `shared` imports no slice
and holds no business logic.

## Decisions

- Public entry point per slice, not consumer-owned ports: `ruleInForceAt` is a SQL fragment composed
  inside quote's candidate query (one round trip); a runtime port cannot be spliced into SQL.
- `@Roles` + `ROLES_KEY` + `Role` move to `auth`; `@Public`, `@Actor`, `subjectOf` stay in shared
  (they only know "a subject id", no business role).
- `UnknownSegmentError` duplicated in `quote/domain` and `report/domain` (a domain imports no slice).
- Business test builders move to their slice's `testing/`; `createTestApp` and the probe routes move
  to a root `testing/` (they compose the whole AppModule, like `main.ts`).
- `back/scripts/` dissolved: report CLI to `report/cli/` (slice composition root, like `module.ts`);
  `generate-openapi.ts` to the back root next to `main.ts` (it boots AppModule).

## Steps

- [x] Move `rule-in-force-at.ts` to pricing-rule, `pricing-rule/public.ts`
- [x] Move role + `@Roles` to auth, `auth/public.ts`, `auth/testing/public.ts`
- [x] `UnknownSegmentError`, test builders, createTestApp, probe
- [x] Dissolve `back/scripts/`
- [x] ESLint boundary rules
- [x] Docs: architecture.md, ADR 0021, README, acceptance criteria
- [x] Checks: format, lint, typecheck, unit, touched int/e2e, openapi unchanged
- [x] Folders of about 6-8 files: sub-folders by use case or concept, one commit per area
- [ ] PR
