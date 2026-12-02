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

## Addendum — the BFF verifies the token (2026-12-02, lot L7)

The Next.js BFF reads the role and expiry from the token to gate pages and draw the shell. Decoding without verifying would let anyone with a forged cookie (`alg: none`, edited payload) see signed-in pages and a role they do not have, even though every API call would still be refused.

- The front gets the API's `JWT_SECRET` (server-only, at least 32 characters, never in the client bundle) and verifies each session token with `jose.jwtVerify`, `HS256` only, the API's issuer, audience and `typ`. A forged, malformed or expired token counts as no session and its cookies are cleared.
- **Why sharing the secret is acceptable here**: both processes belong to the same system, are deployed together by the same team and already trust each other (the BFF holds every user's token). The secret stays on servers.
- **Cost**: whoever can read the front's environment can mint tokens; rotating the secret means redeploying both.
- **Alternative**, for a front run by another team or exposed more widely: asymmetric signing (RS256/EdDSA) with the API publishing a JWKS; the BFF only holds the public key. This is the path of the group's OIDC provider mentioned above.
