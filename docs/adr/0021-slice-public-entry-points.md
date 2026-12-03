# 0021 — Slices meet through public entry points, shared stays technical

- Status: Accepted, amended by [0023](0023-published-read-models.md) (`pricing-rule/public.ts` publishes `offerInForceAt`, the same predicate over the published views; `ruleInForceAt` stays inside the slice for its rule list), and by [0028](0028-rule-shadowing-and-history.md) (one domain-only entry point, `pricing-rule/domain/public.ts`, publishes the ranking of ADR 0013; it is the only file of another slice a domain may import, and `quote`'s domain prices with it)
- Date: 2026-12-02

## Context

[ADR 0004](0004-vertical-slices-clean-architecture.md) cuts the back-end into slices plus a `shared/` folder, but nothing stopped business code from settling in `shared` or a slice from importing another slice's internals. Both happened: `shared` held `ruleInForceAt` (which rule is in force at an instant, used by `pricing-rule` and `quote`), the roles and `@Roles`, `UnknownSegmentError`, and test builders that insert catalog rows and pricing rules; `report` imported `pricing-rule/domain/` files and the e2e tests of four slices imported `auth/domain/token-issuer.ts`. A `shared` folder that collects business code is a boundary leaking: every slice ends up coupled to every other through it.

Two designs let a slice use a concept that another slice owns:

1. **A public entry point**: the owner publishes one file, `<slice>/public.ts`, and ESLint allows no other import into the slice.
2. **A consumer-owned port**: each consumer declares a port in its `domain/`, the owner implements it and the Nest modules wire it.

## Decision

- **Public entry points.** Each slice that others need exposes `<slice>/public.ts` (`auth`: `@Roles`, `ROLES`, `Role`; `pricing-rule`: `ruleInForceAt`, the rule kinds and statuses) and, for test code, `<slice>/testing/public.ts` (`auth`: `issueTestToken`, `withFakeCaptcha`; `catalog` and `pricing-rule`: row builders). The port option was rejected for this code base: `ruleInForceAt` is a SQL fragment that `quote` splices into its candidate query so that pricing stays one round trip; a runtime port cannot be spliced into SQL, and would cost a second query or leak SQL into a domain port. The other shared concepts are constants, types and a decorator, which a port does not fit either.
- **`shared` is technical only.** It may hold `DomainError`, `Clock`, database, config, HTTP edge, observability and test harness helpers, imports no slice and not `app.module.ts`. `@Public`, `@Actor` and `subjectOf` stay in `shared`: they only know a subject id. `@Roles` names business roles, so it moves to `auth` with `ROLES_KEY`, next to the `RolesGuard` that reads it.
- **Domains stay closed.** The domain layer still imports only its own slice's domain and the shared domain, never a `public.ts`; `UnknownSegmentError` is declared in the `quote` and `report` domains, each its own refusal.
- **Composition roots sit outside the slices** and may import any of them: `app.module.ts`, `main.ts`, `generate-openapi.ts`, the report command `report/cli/` (a composition root of its slice, like `module.ts`) and the app-wide test harness `back/testing/` (`createTestApp`, probe routes).
- **ESLint enforces it.** `@typescript-eslint/no-restricted-imports` (kept apart from the layer rules of the core `no-restricted-imports`, so both apply) forbids a slice to import another slice except its `public.ts`, or `testing/public.ts` from a test file, and forbids `shared` to import any slice.

## Consequences

- What a slice offers the others is one short file to read and review; its internals can move freely.
- A new cross-slice need is a visible change to a `public.ts`, not a quiet import.
- The boundary regex reads relative paths: a sub-folder must not be named after a slice, or it would be mistaken for one.
