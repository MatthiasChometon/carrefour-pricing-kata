# Plan: front, e2e and devops architecture fixes

Rule: a front feature (`auth`, `pricing-rule`, `quote`, `report`, `shell`) imports only `shared/`
(and the root `messages/` catalogues through `shared/i18n`); it never imports another feature;
`shared/` imports no feature. ESLint enforces it (`import/no-restricted-paths`).

## Decisions

- Reference data used by several features moves to `shared/`, named by concept: `shared/catalog/`
  (products, categories, segments), `shared/pricing-vocabulary/` (rule kinds and statuses, their
  names and badge), `shared/session/` (role, session cookie reader/writer), `shared/url-params/`.
- `callApiAsUser` becomes `shared/api/authenticated-client.ts`; it reads the session through
  `shared/session`, so no port is needed: `auth` keeps sign-in, sign-out and the page gate.
- Root `i18n/` and `security/` move under `shared/`; `messages/*.json` stay at the root (data).
- `front/testing/` (Vitest wiring) becomes `front/vitest-setup/`; render helpers stay in
  `shared/testing/`.
- Problem codes: the OpenAPI document types `code` as a plain string, so the typed list lives in
  `shared/api/problem-code.ts`; an unknown code shows a translated generic message + reference,
  never the API `detail`.

## Steps

- [x] Moves: session, role, catalog, pricing vocabulary, sort order, i18n, security, vitest-setup
- [x] pricing-rule root → access/ + data/; quote → form/ + result/; NoValue → shared/ui
- [x] ESLint boundaries + client-files restriction
- [x] Code: form values, rule-form/simulator split, edit loader, form-data, page layout, guard,
      segment name, problem codes, roles/kinds from schema, global-error messages, i18n A/B
- [x] e2e: seeded periods on SEED_TODAY, future dates from the real clock, page objects + DEMO_USERS, lighthouse storage state
- [x] devops/CI: load script, GitLab pnpm scripts, SHA pins, compose anchors, Dockerfile ENV,
      seed constants, engines, vscode
- [x] Docs: architecture.md (front/e2e/devops), ADR 0025, performance.md, debrief
- [x] Checks + PR
