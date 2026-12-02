# 0008 — JWT with roles, token kept server-side by a BFF

- Status: Accepted
- Date: 2026-12-02

## Context

The kata asks for JWT authentication. Two personas need different rights: the pricing manager writes rules, the data analyst only reads reports. A token stored in `localStorage` is readable by any injected script.

## Decision

- `POST /auth/token` exchanges credentials for a **short-lived HS256 JWT** whose claims carry the user id and role. The secret must be at least 32 characters or the API refuses to start.
- A **global guard** makes every route private by default; `@Public()` opts out (health, token, docs) and `@Roles()` restricts by role.
- The Next.js app is a **Backend-for-Frontend**: a Server Action calls `/auth/token` and stores the JWT in an **httpOnly, Secure, SameSite=Lax cookie**; server components and actions forward it as a Bearer token. Browser JavaScript never sees it.

## Consequences

- Stateless API, easy to load-test and scale horizontally.
- XSS cannot steal the token; CSRF is limited by SameSite and the origin check of Server Actions.
- No refresh token or revocation list in the kata's scope; in production the group's OIDC provider (RS256, JWKS) would replace the local issuer, and only the guard would change.
