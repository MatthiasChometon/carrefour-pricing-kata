# 0025 — Front features import only shared, checked by ESLint

- Status: Accepted
- Date: 2026-12-02

## Context

The front is cut into features like the API ([ADR 0004](0004-vertical-slices-clean-architecture.md)): `auth`, `pricing-rule`, `quote`, `report`, `shell`. Nothing enforced the cut, and it leaked:

- `callApiAsUser`, the role and the session cookie reader lived in `auth/`, and every feature imported them.
- `report` and `quote` imported `pricing-rule` internals: the status badge, the kind names, the kinds list, the sort order.
- `catalog/` (products, categories, segments) was used by three features without being declared as shared.
- The root `i18n/` and `security/` folders sat outside `shared/` while `shared/` imported them.

The back answered the same problem with per-slice `public.ts` entry points ([ADR 0021](0021-slice-public-entry-points.md)). In the front, what crosses features is not behaviour owned by one feature: it is reference vocabulary (a rule status and its badge, a segment name, a role) and technical plumbing (the authenticated API client, forms, formatting).

## Decision

- **A feature imports only `shared/`** (and the root `messages/` catalogues through `shared/i18n`), never another feature. **`shared/` imports no feature**, nor `app/` or `proxy.ts`. `import/no-restricted-paths` enforces both, so a wrong import fails the lint.
- **`shared/` is organised by concept**, never `utils/`:
  - technical: `api/` (authenticated client, typed problem codes), `env/`, `form/`, `format/`, `i18n/`, `monitoring/`, `security/`, `validation/`, `ui/`, `testing/`;
  - reference vocabulary: `session/` (role, session cookie), `catalog/`, `pricing-vocabulary/` (rule kinds and statuses, their names and badge), `url-params/`.
- **`auth/` keeps only what is its own**: sign-in, sign-out and the page gate. It reads and writes the session through `shared/session/`, so no port is needed.
- **Routes compose features.** `app/` may import any feature; a page checks the session, parses its URL and wires a feature's loader and view.
- **Values come from the contract where it has them.** Rule kinds and statuses are derived from the generated OpenAPI types. Roles and problem codes are typed lists in `shared/` because the API document types them as plain strings; an unknown problem code shows a generic translated message with the correlation id, never the API's `detail`.
- The Vitest wiring moves to `vitest-setup/`; `shared/testing/` keeps the render helpers that specs import.

Rejected: per-feature `public.ts` as in the back. Every shared part found was reference data or plumbing, which no single feature owns; publishing it from `pricing-rule` would make `report` depend on the rule editor to show a badge.

## Consequences

- A feature can be read, moved or deleted without opening another one; a new cross-feature need shows up as a change under `shared/`.
- `shared/` grows with reference vocabulary. Anything there must make sense without a feature's context; behaviour stays in its feature.
- The zones are folders resolved from `front/` (`./pricing-rule`, `./shared`…), not name patterns: a sub-folder may share a feature's name without being taken for it, and a new feature must be added to the `FEATURES` list of `eslint.config.mts` to be checked.
