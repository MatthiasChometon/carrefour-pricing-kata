# 0002 — NestJS running on the Express adapter

- Status: Accepted
- Date: 2026-12-02

## Context

The kata asks for "a REST API with Node.js and Express" and a Clean Architecture. Raw Express gives routing and middleware but no module system, dependency injection, validation pipeline or OpenAPI generation; each would be hand-rolled and become code to defend.

## Decision

Use **NestJS 12 with `@nestjs/platform-express`**. Express remains the HTTP server — its middleware (helmet, body limits) is used directly — while Nest provides modules, dependency injection, guards (JWT, roles), pipes (validation), exception filters (the kata's "error-handling middleware") and `@nestjs/swagger`.

Nest is kept **at the edge**: domain entities and use cases do not import `@nestjs/*`; they are wired by `useFactory` providers in each slice's `module.ts`. ESLint forbids the import.

## Consequences

- The Express requirement is met literally: the app is a `NestExpressApplication` and its HTTP adapter is an Express instance.
- Less glue code, a conventional structure any Nest developer recognises.
- Swapping Nest out would only touch `application/` and `module.ts`; the domain would not move.
- Cost: decorators and reflection metadata (`emitDecoratorMetadata`), so tests compile with SWC instead of esbuild.
