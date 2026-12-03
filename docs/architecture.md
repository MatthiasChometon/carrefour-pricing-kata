# OnePrice — Architecture

This document follows the structure of [arc42](https://arc42.org) (trimmed to what this project needs) and draws its diagrams with the [C4 model](https://c4model.com) levels: **context → containers → components → code**. Diagrams are written in Mermaid, so they live next to the code, are reviewed in merge requests and render natively on GitLab and GitHub.

Each significant choice is recorded as an **Architecture Decision Record** in [`docs/adr/`](adr/README.md); this document links to them instead of repeating the reasoning.

| #   | Section                                                  | Answers                                   |
| --- | -------------------------------------------------------- | ----------------------------------------- |
| 1   | [Goals](#1-goals)                                        | What must the system do, and do well?     |
| 2   | [Constraints](#2-constraints)                            | What was imposed?                         |
| 3   | [Context](#3-context--c4-level-1)                        | Who uses it, what does it talk to?        |
| 4   | [Solution strategy](#4-solution-strategy)                | The handful of decisions that shape it    |
| 5   | [Building blocks](#5-building-blocks--c4-levels-2-and-3) | Containers, components, slices            |
| 6   | [Runtime view](#6-runtime-view)                          | How the main scenarios flow               |
| 7   | [Pricing engine](#7-pricing-engine)                      | How a price is computed and conflicts end |
| 8   | [Deployment view](#8-deployment-view)                    | Where it runs                             |
| 9   | [Cross-cutting concepts](#9-cross-cutting-concepts)      | Errors, security, money, time, tests      |
| 10  | [Quality requirements](#10-quality-requirements)         | Measurable budgets, and how they fail CI  |
| 11  | [Risks and technical debt](#11-risks-and-technical-debt) | What we knowingly left out                |
| 12  | [Glossary](#12-glossary)                                 | Business words                            |

> **Status.** Describes the code as it is on `main`. What is not built is marked _(not built)_ and listed in [§11](#11-risks-and-technical-debt); the delivery history is in [`docs/plans/kata-pricing.md`](plans/kata-pricing.md).

---

## 1. Goals

**Business goal.** The kata's Digital Factory Merchandise team at Carrefour needs a back-end service to manage dynamic pricing rules for thousands of products. _OnePrice_ is the head-office tool where:

- a **pricing manager** creates and maintains pricing rules — percentage off, fixed amount off, buy X get Y (a generalisation of the brief's buy-one-get-one) — targeted at a product or a whole category, a customer segment, a period and optional time windows (US1);
- the pricing manager **simulates the final price of a basket** in the back office (`POST /quotes`), and every line tells which rule applied;
- a **data analyst** measures how effective each rule was, straight from SQL views (US2).

**Top quality goals**, in priority order:

| Priority | Quality goal        | Concretely                                                                                                       |
| -------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1        | **Correctness**     | A price is never negative, never off by a cent; when rules conflict the outcome is deterministic and explained.  |
| 2        | **Data integrity**  | The database itself refuses an invalid rule (constraints), whatever the client.                                  |
| 3        | **Performance**     | Reads p95 ≤ 300 ms, writes p95 ≤ 400 ms under load; reports stay fast on the [seed](data-model.md#seed)'s sales. |
| 4        | **Security**        | Every endpoint authenticated and role-checked; no secret in the browser.                                         |
| 5        | **Maintainability** | Business rules testable without a database or a framework; layers enforced by the linter, not by goodwill.       |

## 2. Constraints

| Imposed by the kata                                            | How it is honoured                                                                                                      |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Node.js 18+ REST API with **Express**                          | NestJS running **on** `@nestjs/platform-express` — [ADR-0002](adr/0002-nestjs-on-express.md)                            |
| **Clean Architecture** (domain / application / infrastructure) | Three folders per slice, dependency rule checked by ESLint — [ADR-0004](adr/0004-vertical-slices-clean-architecture.md) |
| **PostgreSQL, hand-written SQL, no ORM**                       | `pg` driver, parameterised SQL in repositories — [ADR-0003](adr/0003-hand-written-sql-no-orm.md)                        |
| JWT authentication, error-handling middleware, Swagger/OpenAPI | §9 Security, §9 Errors, `/docs`                                                                                         |
| Unit **and** integration tests                                 | §9 Testing strategy                                                                                                     |
| SQL setup scripts, README, optimisation explained              | `back/db/`, [`docs/data-model.md`](data-model.md), [`docs/sql-optimisation.md`](sql-optimisation.md)                    |

Chosen constraints (not imposed): TypeScript strict, pnpm monorepo, Next.js front-end (React, for the bonus frontend), Docker for every dependency.

## 3. Context — C4 level 1

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart TB
    manager["👤 <b>Pricing manager</b><br/>Merchandise team<br/><i>Creates and tunes pricing rules</i>"]
    analyst["👤 <b>Data analyst</b><br/>Merchandise team<br/><i>Measures rule effectiveness</i>"]
    oneprice["<b>OnePrice</b><br/><i>Software system</i><br/>Manages pricing rules, prices baskets,<br/>reports on rule effectiveness"]
    bigquery["<b>BigQuery</b><br/><i>External system, optional</i><br/>Group data warehouse"]

    manager -- "Manages rules, simulates baskets<br/>[HTTPS]" --> oneprice
    analyst -- "Reads reports<br/>[HTTPS, SQL views]" --> oneprice
    oneprice -. "Exports the closed daily rule statistics<br/>[BigQuery load jobs, optional]" .-> bigquery

    classDef person fill:#08427b,stroke:#052e56,color:#fff
    classDef system fill:#1168bd,stroke:#0b4884,color:#fff
    classDef external fill:#999,stroke:#6b6b6b,color:#fff
    class manager,analyst person
    class oneprice system
    class bigquery external
```

_No checkout calls OnePrice: `POST /quotes` is a back-office simulator that stores nothing and is not a till integration (a real checkout would be a new external system and a new ADR). BigQuery is outside the kata's scope: the export is a bonus behind the `ReportExporter` port of the `report` slice, off unless configured (section 6.4, [ADR 0019](adr/0019-bigquery-export.md))._

## 4. Solution strategy

| Problem                                               | Strategy                                                                                                | Decision                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Express is imposed but raw Express gives no structure | NestJS on the Express adapter: modules, DI, guards, pipes, Swagger — Express stays the HTTP engine      | [0002](adr/0002-nestjs-on-express.md)                                                           |
| No ORM                                                | Repositories write SQL by hand with `pg`; the schema is the source of truth, guarded by constraints     | [0003](adr/0003-hand-written-sql-no-orm.md)                                                     |
| Keep business rules independent                       | Vertical slices, each split into domain / application / infrastructure; the domain imports no framework | [0004](adr/0004-vertical-slices-clean-architecture.md)                                          |
| Money must be exact                                   | Integer cents end to end, rounding happens once, at a documented place                                  | [0005](adr/0005-money-in-integer-cents.md)                                                      |
| Several rules can match the same line                 | SQL selects the candidates, the domain resolves conflicts with a fixed, tested policy                   | [0006](adr/0006-conflict-resolution-policy.md), [0013](adr/0013-quote-rounding-and-stacking.md) |
| Schema must evolve safely                             | Versioned plain-SQL migrations, a 100-line runner with checksums and an advisory lock                   | [0007](adr/0007-plain-sql-migrations.md)                                                        |
| Two roles, a browser front-end                        | JWT with roles; the front is a BFF that keeps the token in an httpOnly cookie                           | [0008](adr/0008-jwt-roles-and-bff.md)                                                           |
| Errors must be consistent and useful                  | One global exception filter answering RFC 9457 `application/problem+json`                               | [0009](adr/0009-problem-details-errors.md)                                                      |
| Accessible, fast back-office UI                       | Next.js App Router + shadcn/ui on Radix primitives + Tailwind CSS                                       | [0010](adr/0010-nextjs-and-shadcn-ui.md)                                                        |
| Sales must keep pointing at their rule                | Hard-delete only a draft no sale refers to; anything else is archived                                   | [0012](adr/0012-delete-only-unused-drafts.md)                                                   |

## 5. Building blocks — C4 levels 2 and 3

### 5.1 Containers (level 2)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart TB
    manager["👤 Pricing manager"]
    analyst["👤 Data analyst"]

    subgraph oneprice["OnePrice — software system"]
        direction TB
        front["<b>Back-office web app</b><br/><i>Next.js 16, React 19, shadcn/ui</i><br/>Server-rendered UI + BFF:<br/>holds the JWT in an httpOnly cookie,<br/>proxy.ts gates pages + nonce CSP"]
        api["<b>Pricing API</b><br/><i>Node.js, NestJS on Express</i><br/>REST/JSON, OpenAPI on /docs,<br/>JWT + roles"]
        db[("<b>Pricing database</b><br/><i>PostgreSQL 17</i><br/>Rules, products, sales,<br/>audit log, report views")]
    end

    turnstile["Cloudflare Turnstile<br/><i>external</i>"]
    sentry["Sentry<br/><i>external, optional</i>"]
    bigquery["BigQuery<br/><i>external, optional</i>"]
    front -. "Sign-in challenge<br/>[browser widget]" .-> turnstile
    api -. "Verifies the challenge<br/>[HTTPS siteverify]" .-> turnstile
    front & api -. "Unexpected errors<br/>[HTTPS, scrubbed]" .-> sentry
    api -. "Exports closed daily statistics<br/>[load jobs]" .-> bigquery
    manager -- "Uses, incl. the basket simulator [HTTPS]" --> front
    analyst -- "Uses [HTTPS]" --> front
    analyst -. "Queries report views<br/>[SQL; read-only role not built]" .-> db
    front -- "Calls [REST/JSON + Bearer JWT],<br/>typed from openapi.json" --> api
    api -- "Reads/writes<br/>[SQL over TCP, pg pool]" --> db

    classDef person fill:#08427b,stroke:#052e56,color:#fff
    classDef container fill:#438dd5,stroke:#2e6295,color:#fff
    classDef database fill:#438dd5,stroke:#2e6295,color:#fff
    classDef external fill:#999,stroke:#6b6b6b,color:#fff
    class manager,analyst person
    class front,api container
    class turnstile,sentry,bigquery external
    class db database
```

### 5.2 Components of the Pricing API (level 3)

The API is cut into **vertical slices** — one per business capability — rather than horizontal layers for the whole app. Each slice owns its three Clean Architecture layers.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart LR
    subgraph api["Pricing API"]
        direction TB
        subgraph rule["pricing-rule"]
            rc["PricingRuleController<br/><i>CRUD, activate, archive, history</i>"]
            ruc["CreatePricingRule, GetPricingRule,<br/>ListPricingRules, UpdatePricingRule,<br/>ChangePricingRuleStatus, DeletePricingRule,<br/>GetRuleShadowing, GetRuleHistory"]
            rr["PgPricingRuleRepository"]
            rpub["public.ts<br/><i>offerInForceAt, rule kinds</i>"]
            rdpub["domain/public.ts<br/><i>ranking: resolveLine</i>"]
        end
        subgraph quote["quote"]
            qc["QuoteController<br/><i>POST /quotes</i>"]
            quc["QuoteBasket<br/><i>+ BasketPricer, RuleConflictResolver</i>"]
            qr["PgCandidateRuleFinder"]
        end
        subgraph report["report"]
            rpc["ReportController<br/><i>GET /reports/rules/…,<br/>POST /reports/refresh, /reports/exports</i>"]
            rpuc["ReportRuleEffectiveness, ReportTopRules,<br/>ReportRuleDailyStats, ReportRuleUplift,<br/>RefreshRuleDailyStats, ExportRuleDailyStats"]
            rpr["PgRuleReportReader, PgReportedRuleDirectory,<br/>PgDailyStatsRefresher, BigQueryReportExporter<br/><i>SQL functions, views,<br/>materialized view</i>"]
        end
        subgraph catalog["catalog"]
            cc["CatalogController<br/><i>GET /products, /categories,<br/>/customer-segments</i>"]
            cuc["BrowseCatalog"]
            cr["PgCatalogReader"]
        end
        subgraph auth["auth"]
            ac["AuthController<br/><i>POST /auth/token</i>"]
            auc["IssueAccessToken"]
            guard["JwtGuard + RolesGuard<br/><i>global</i>"]
            apub["public.ts<br/><i>@Roles, Role</i>"]
        end
        subgraph shared["shared"]
            filter["ProblemDetails filter"]
            pool["pg Pool + migration runner"]
            config["Validated config"]
            kernel["DomainError, Clock, DomainEvent,<br/>@Public, @Actor"]
            sqlw["SqlWhereBuilder,<br/>constraint problem registry"]
        end
    end
    db[("PostgreSQL")]

    rc --> ruc --> rr
    qc --> quc --> qr
    rpc --> rpuc --> rpr
    cc --> cuc --> cr
    ac --> auc
    rr --> pool
    cr --> pool
    qr --> pool
    rpr --> pool
    pool --> db
    qr -. "offerInForceAt" .-> rpub
    quc -. "resolveLine" .-> rdpub
    rc & qc & rpc & cc -. "@Roles" .-> apub

    classDef app fill:#dbeafe,stroke:#1d4ed8,color:#0f172a
    classDef dom fill:#fff4d6,stroke:#b8860b,color:#0f172a
    classDef infra fill:#e5e7eb,stroke:#4b5563,color:#0f172a
    classDef database fill:#438dd5,stroke:#2e6295,color:#fff
    class rc,qc,rpc,cc,ac,guard,filter,apub app
    class ruc,quc,rpuc,cuc,auc,kernel,rdpub dom
    class rr,qr,rpr,cr,pool,config,rpub,sqlw infra
    class db database
```

_Colours match the layers of §5.3: **blue** = application (HTTP edge), **yellow** = domain (pure business code), **grey** = infrastructure (PostgreSQL adapters). Dotted arrows are the only imports between slices in production code: each goes through an entry point of the other slice, its `public.ts` ([ADR 0021](adr/0021-slice-public-entry-points.md)) or, for `quote`'s domain, the domain-only `pricing-rule/domain/public.ts` that publishes the ranking ([ADR 0028](adr/0028-rule-shadowing-and-history.md))._

| Slice          | Responsibility                                                                                                                                                               | Endpoints                                                                                                                                                                                                                                                                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pricing-rule` | US1 — lifecycle of a rule (draft → active → archived), validation, versioning                                                                                                | `GET/POST /pricing-rules`, `GET/PATCH/DELETE /pricing-rules/:id` (delete: unused drafts only, [ADR 0012](adr/0012-delete-only-unused-drafts.md)), `POST /pricing-rules/:id/activate`, `POST /pricing-rules/:id/archive`, `GET /pricing-rules/:id/history`; a rule and an activation carry its `shadowing` ([ADR 0028](adr/0028-rule-shadowing-and-history.md)) |
| `quote`        | Price a basket for a segment at an instant, explain which rules applied                                                                                                      | `POST /quotes`                                                                                                                                                                                                                                                                                                                                                 |
| `report`       | US2 — effectiveness per rule, top/flop, daily trend, uplift; read-only; publishes its own rule kinds and statuses                                                            | `GET /reports/rules/effectiveness`, `GET /reports/rules/top`, `GET /reports/rules/:id/daily`, `GET /reports/rules/:id/uplift`, `POST /reports/refresh`, `POST /reports/exports` (pricing manager)                                                                                                                                                              |
| `catalog`      | The products, categories and customer segments a rule targets; publishes `catalog_product` and `catalog_customer_segment` for the other slices                               | `GET /products`, `GET /categories`, `GET /customer-segments`                                                                                                                                                                                                                                                                                                   |
| `auth`         | Issue JWTs, guard every route by role                                                                                                                                        | `POST /auth/token`                                                                                                                                                                                                                                                                                                                                             |
| `health`       | Liveness and readiness probes (`CheckReadiness` use case)                                                                                                                    | `GET /health/live`, `GET /health/ready`                                                                                                                                                                                                                                                                                                                        |
| `shared`       | Technical and cross-cutting only: DB pool, migrations, SQL `WHERE` builder, clock, `DomainError`, HTTP edge (problem details, validation, client IP), observability, testing | —                                                                                                                                                                                                                                                                                                                                                              |

**What goes in `shared`.** Only technical, cross-cutting code that knows no business concept: a slice may import `shared`, `shared` imports no slice (nor `app.module.ts`), and business code found in `shared` is the sign of a leaking boundary. A concept used by several slices stays in the slice that owns it and is published through that slice's **public entry point**, `<slice>/public.ts` (`<slice>/testing/public.ts` for test builders): `offerInForceAt` (which rule is in force at an instant, over the published views) and the rule kinds belong to `pricing-rule`, the roles and `@Roles` to `auth`. A slice never imports another slice's internals. Both rules are ESLint errors ([ADR 0021](adr/0021-slice-public-entry-points.md)). The composition roots, `app.module.ts`, `main.ts`, `generate-openapi.ts`, `back/config/` and the app-wide test harness in `back/testing/`, sit outside the slices and may import any of them.

**What a slice registers.** `shared` offers mechanisms, the slices fill them in ([ADR 0024](adr/0024-back-architecture-fixes.md)): each slice module registers the problem codes of its own database constraints, owns its section of the configuration (composed and validated at once by `back/config/loadConfig`) and lists its tables in `testing/public.ts` for `clearTestData`. `report` keeps its own words for the reported rules (`REPORTED_RULE_KINDS`, `REPORTED_RULE_STATUSES`), checked against `pricing-rule/public.ts` by a contract test, so the report API does not follow the pricing-rule model.

### 5.3 Inside a slice — the dependency rule (level 4)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart TB
    subgraph infrastructure["infrastructure — adapters"]
        repo["PgPricingRuleRepository<br/><i>implements the port with SQL</i>"]
    end
    subgraph application["application — delivery"]
        ctrl["Controller + DTOs<br/><i>HTTP ⇄ use case, validation, OpenAPI</i>"]
    end
    subgraph domain["domain — pure TypeScript, no framework"]
        uc["Use cases<br/><i>CreatePricingRule…</i>"]
        entity["Entities & value objects<br/><i>PricingRule, Money, Discount</i>"]
        port["Ports<br/><i>abstract class PricingRuleRepository</i>"]
    end
    module["module.ts<br/><i>composition root: useFactory wiring</i>"]

    ctrl --> uc
    uc --> entity
    uc --> port
    repo -. "implements" .-> port
    module --> ctrl
    module --> repo
    module --> uc

    classDef dom fill:#fff4d6,stroke:#b8860b,color:#000
    classDef app fill:#dbeafe,stroke:#1d4ed8,color:#000
    classDef infra fill:#e5e7eb,stroke:#4b5563,color:#000
    class uc,entity,port dom
    class ctrl app
    class repo infra
```

- **Arrows point inwards only.** `domain/` imports nothing from `application/`, `infrastructure/`, NestJS, Express or `pg`, and of another slice only `pricing-rule/domain/public.ts`, the ranking of ADR 0013 and nothing else ([ADR 0028](adr/0028-rule-shadowing-and-history.md)); `application/` never imports `infrastructure/`. Both rules are **ESLint errors** (`no-restricted-imports` in [`back/eslint.config.mts`](../back/eslint.config.mts)), so CI fails if a layer leaks. A third rule (`@typescript-eslint/no-restricted-imports`) keeps the slice boundaries of §5.2.
- Use cases and entities carry **no decorators**: they are plain classes/functions, unit-tested without Nest or a database. The `module.ts` of the slice wires them with `useFactory` providers; the port (an abstract class) doubles as the injection token.

### 5.4 Components of the back-office (level 3)

The front follows the same vertical slices as the API, as features: `pricing-rule/`, `quote/`, `report/`, `auth/` (sign-in, sign-out, the page gate) and `shell/` (header, navigation, theme). `app/` only holds the routes: each `page.tsx` checks the session, parses its URL and hands it to a feature's loader and view.

`shared/` holds what several features use, named by concept, never `utils/` ([ADR 0025](adr/0025-front-feature-boundaries.md)):

- technical parts: `api/` (the authenticated client, the typed problem codes), `env/`, `form/` (FormData readers, the checked form-action hook), `format/`, `i18n/`, `monitoring/`, `security/`, `validation/`, `ui/` (shadcn/ui primitives at its root, the app's own components in `ui/page/` (`PageMain`) and `ui/state/` (empty, error and missing-value states)), `testing/` (render helpers; the Vitest wiring is `vitest-setup/`);
- reference vocabulary read by several features: `session/` (role, session cookie), `catalog/` (products, categories, segments), `pricing-vocabulary/` (rule kinds and statuses, their names and badge), `url-params/` (sort order).

A feature imports only `shared/`, never another feature, and `shared/` imports no feature: `import/no-restricted-paths` fails the lint otherwise. The rule kinds and statuses come from the generated OpenAPI types; the roles are listed once in `shared/session/` because the API document has no enum for them. Problem codes are a typed list in `shared/api/`: an unknown code shows a generic translated message with the correlation id, never the API's `detail`.

Inside a slice, a folder keeps about six to eight files at its root, tests included; past that it splits into sub-folders named after a use case or a concept (`report/domain/effectiveness/`, `pricing-rule/domain/status/`), never `utils/` or `types/`. Sub-folders are never named after a slice, which the boundary rule would mistake for one. The exceptions are deliberate: `app/` routes, root config files, `db/migrations/`, the Playwright screenshots, and the root of `front/shared/ui/`, which stays flat because it is the shadcn/ui registry output that `components.json` writes to and that people expect to find in one place; the app's own components sit beside it in `ui/page/` and `ui/state/`, so the root holds only that output.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'edgeLabelBackground': '#ffffff'}}}%%
flowchart LR
    browser["Browser"]
    subgraph next["Next.js server (BFF)"]
        direction TB
        page["app/[locale]/(app)/…/page.tsx<br/><i>route: URL → params (zod)</i>"]
        loader["&lt;slice&gt;/*-data.ts<br/><i>server-only loaders → ApiResult</i>"]
        action["&lt;slice&gt;/*.action.ts<br/><i>Server Actions: role check,<br/>zod, problem → field errors</i>"]
        view["&lt;slice&gt;/*-view.tsx<br/><i>server components:<br/>four states per block</i>"]
        client["client islands<br/><i>forms (useActionState), confirm dialogs,<br/>refresh button, trend chart</i>"]
        api_client["shared/api<br/><i>openapi-fetch + Bearer from the cookie</i>"]
    end
    api["Pricing API"]

    browser -- "GET with search params" --> page
    page --> loader --> api_client
    page --> view --> client
    browser -- "form post" --> action --> api_client
    api_client -- "REST/JSON" --> api
```

- **Server first.** Lists, details and the dashboard are server components: no data fetching in the browser, no client cache to keep in sync. A mutation ends with a redirect or `router.refresh()`, which renders the page again on the server.
- **One-way imports.** Only Server Actions and the server modules of `shared/` (`api/`, `env/`, `session/`) import the raw API client or the server env; any other file (component, hook, page, loader) is refused by an ESLint rule. Loaders call the authenticated client and are marked `server-only`.
- **Small components.** A form is a set of fieldset components plus a hook that owns its submission (`useRuleFormSubmit`, `useSimulation`, both on the shared `useCheckedFormAction`); Server Actions that change a rule's status go through one guard (role check, input parsing).
- **Each block fails on its own.** A loader returns `ApiResult<T>` (`{ ok, data }` or `{ ok: false, problem }`), so the dashboard shows its top/flop while the trend shows an error with its correlation id and a retry.
- **State in the URL**, charts with a data table: [ADR 0017](adr/0017-dashboard-charts-and-url-state.md).

### 5.5 Domain model (DDD)

The two slices that carry business rules, `pricing-rule` and `quote`, model them as explicit objects: an aggregate root, value objects and domain services, all plain TypeScript classes with no decorator ([ADR 0022](adr/0022-object-oriented-domain-model.md)). The other slices are thin on purpose: `catalog` is reference data, `auth` and `health` technical. `report` stays functional on purpose: it is the read side of a CQRS split, it changes no state and has no invariant to guard, and its figures are integer cents that PostgreSQL sums and averages in SQL, so wrapping each row in `Money` objects would only move the aggregation out of the database.

**Bounded contexts and context map.** Each slice is a bounded context with its own words; they meet only through published contracts.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart LR
    rule["<b>Rule management</b><br/>pricing-rule<br/><i>PricingRule aggregate</i>"]
    quote["<b>Pricing</b><br/>quote<br/><i>BasketPricer, RuleConflictResolver</i>"]
    catalog["<b>Catalog</b><br/>catalog<br/><i>products, segments</i>"]
    report["<b>Effectiveness</b><br/>report<br/><i>read models</i>"]
    auth["<b>Identity</b><br/>auth<br/><i>roles</i>"]

    rule -- "published views pricing_rule_offer, pricing_rule_offer_window<br/>+ offerInForceAt (public.ts), ranking resolveLine (domain/public.ts)" --> quote
    catalog -- "published views catalog_product,<br/>catalog_customer_segment" --> quote
    rule -. "rule kinds (public.ts, contract test only)" .-> report
    rule -- "published views pricing_rule_reported,<br/>pricing_rule_offer_window" --> report
    catalog -- "published views catalog_product,<br/>catalog_customer_segment" --> report
    auth -- "@Roles (public.ts)" --> rule & quote & report

    classDef core fill:#fff4d6,stroke:#b8860b,color:#0f172a
    classDef support fill:#e5e7eb,stroke:#4b5563,color:#0f172a
    class rule,quote core
    class catalog,report,auth support
```

_Arrows go from the upstream context to its downstream consumer. Yellow = core domain, grey = supporting. Every solid arrow is an open-host contract: a `public.ts` ([ADR 0021](adr/0021-slice-public-entry-points.md)) or a published SQL view ([ADR 0023](adr/0023-published-read-models.md)). The dotted arrow is the one contract checked only by a test: `report` keeps its own words for the rule kinds and statuses. Neither `quote` nor `report` reads a table of another context: the report code (`PgReportedRuleDirectory`, `RULE_STATS_SQL`) and the reporting SQL functions and views, redefined by migration 0014 over published views, read of other contexts only `pricing_rule_reported`, `pricing_rule_offer_window`, `catalog_product` and `catalog_customer_segment` ([ADR 0026](adr/0026-report-reads-published-views.md)). The other way round, pricing-rule's delete guard reads applied rules through `report_rule_usage`, published by `report` (migration 0015), never `sale_line_applied_rule`. An integration test fails if a report function or view reads a private table again._

**Ubiquitous language.**

| Term                      | Meaning in the code                                                                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PricingRule` (aggregate) | The consistency boundary of a pricing rule: its definition plus its lifecycle (status, version, activation and archiving instants). Changed only through methods |
| `PricingRuleDefinition`   | What a rule says: name, description, discount, target, segment, validity, priority, stackable, weekly schedule. Checked as a whole on create and on patch        |
| `Discount`                | What a rule takes off: `PercentageDiscount`, `FixedAmountDiscount` or `BuyXGetYDiscount`, each checking its own values                                           |
| `RuleTarget`              | A product **or** a category, never both                                                                                                                          |
| `ValidityPeriod`          | `[validFrom, validUntil)`, open-ended when `validUntil` is absent                                                                                                |
| `WeeklySchedule`          | The Paris time windows (`TimeWindow`) a rule is limited to; none means at any time; windows of a day never overlap                                               |
| `Priority`                | An integer in `[0, 1000]`; higher wins between competing rules                                                                                                   |
| Snapshot                  | The plain state of an aggregate (`toSnapshot()`), what the repository stores and gives back to `reconstitute()`                                                  |
| Domain event              | A past-tense fact recorded by the aggregate (`PricingRuleActivated`) and published after the commit                                                              |
| `Money`                   | An amount of integer cents, never negative                                                                                                                       |
| `QuoteDiscount`           | The pricing view of a rule discount: it computes the amount it takes from a `BasketLine`, capped at what is left                                                 |
| `RuleConflictResolver`    | Domain service: picks the applied rules of one line among its candidates (§7, [ADR 0013](adr/0013-quote-rounding-and-stacking.md))                               |
| `BasketPricer`            | Domain service: prices every line of a basket and sums the totals                                                                                                |

**Class diagram.**

```mermaid
classDiagram
    direction LR
    class PricingRule {
        <<aggregate root>>
        +id
        +status
        +version
        +create(id, input, now)$ PricingRule
        +reconstitute(snapshot)$ PricingRule
        +patch(patch, now)
        +activate(expectedVersion, now)
        +archive(expectedVersion, now)
        +delete(now)
        +pullEvents() PricingRuleEvent[]
        +toSnapshot() PricingRuleSnapshot
    }
    class PricingRuleDefinition {
        <<value object>>
        +of(input)$ PricingRuleDefinition
        +restore(stored)$ PricingRuleDefinition
        +toInput()
    }
    class RuleName {
        <<value object>>
        +equals(other)
    }
    class RuleDescription {
        <<value object>>
        +equals(other)
    }
    class Discount {
        <<abstract value object>>
        +kind
        +equals(other)
    }
    class RuleTarget {
        <<value object>>
    }
    class ValidityPeriod {
        <<value object>>
        +hasEndedAt(instant)
    }
    class WeeklySchedule {
        <<value object>>
    }
    class TimeWindow {
        <<value object>>
        +overlaps(other)
    }
    class Priority {
        <<value object>>
    }
    class PricingRuleRepository {
        <<port>>
        +nextId()
        +findById(id)
        +list(query)
        +add(rule, actor)
        +save(rule, actor)
        +delete(rule, actor)
    }
    class DomainEventPublisher {
        <<port>>
        +publish(events)
    }
    PricingRule *-- PricingRuleDefinition
    PricingRuleDefinition *-- RuleName
    PricingRuleDefinition *-- RuleDescription
    PricingRuleDefinition *-- Discount
    PricingRuleDefinition *-- RuleTarget
    PricingRuleDefinition *-- ValidityPeriod
    PricingRuleDefinition *-- Priority
    PricingRuleDefinition *-- WeeklySchedule
    WeeklySchedule *-- "0..*" TimeWindow
    Discount <|-- PercentageDiscount
    Discount <|-- FixedAmountDiscount
    Discount <|-- BuyXGetYDiscount
    PricingRuleRepository ..> PricingRule : reconstitutes / stores snapshots

    class Money {
        <<value object>>
        +cents
        +ofCents(cents)$ Money
        +plus(other)
        +minus(other)
        +times(quantity)
        +percentage(basisPoints)
        +atMost(cap)
    }
    class QuoteDiscount {
        <<abstract value object>>
        +takenFrom(line, amountLeft) Money
    }
    class BasketLine {
        <<value object>>
        +of(unitPrice, quantity)$ BasketLine
        +unitPrice
        +quantity
        +baseTotal
    }
    class RuleConflictResolver {
        <<domain service>>
        +resolve(line, candidates) AppliedRule[]
    }
    class BasketPricer {
        <<domain service>>
        +price(items) PricedBasket
    }
    class CandidateRuleFinder {
        <<port>>
        +find(query) CandidateSearch
    }
    QuoteDiscount <|-- PercentageQuoteDiscount
    QuoteDiscount <|-- FixedAmountQuoteDiscount
    QuoteDiscount <|-- BuyXGetYQuoteDiscount
    QuoteDiscount ..> Money
    BasketLine *-- Money
    BasketPricer --> RuleConflictResolver
    RuleConflictResolver ..> QuoteDiscount
    QuoteBasket --> BasketPricer
    QuoteBasket --> CandidateRuleFinder
```

**How a change flows.** A use case loads the aggregate (`findById` reconstitutes it from a snapshot, without checking it again), calls one method, which checks the invariants, applies the change and records an event, then hands it to the repository: `add` for a new rule (its id comes from `nextId()`, the identity sequence, so the aggregate and its `PricingRuleCreated` event know it), `save` or `delete` for an existing one. The repository writes `toSnapshot()` in one audited transaction, guarded by the version the rule was read at; only after the commit does the use case publish `pullEvents()`. A write the guards refuse is reported as a stale version, an immutable archived rule or a missing rule, and publishes nothing; a refused delete is read again and decided again by the aggregate (the client sent no version, so it is never stale). A patch that changes nothing is not written at all. The store, not the aggregate, stamps the instants with the transaction time (`created_at`, `updated_at`, and `activated_at` or `archived_at` in the `UPDATE` that changes the status), and the aggregate gets them back from the row the write returns.

**Invariants: the aggregate decides, SQL is the last line of defence.** The aggregate owns every business rule: the lifecycle `draft → active → archived`, the frozen pricing fields of an active rule, no activation once the validity has ended, deletion of drafts only. The SQL keeps its guards (`where version = $n`, never rewrite an archived row, delete only an unused draft, `check` constraints, foreign keys, the `23503` race on a sale line), not to decide but to refuse a write that raced with another one between the read and the commit.

**Domain events.**

| Event                  | Recorded by          | Payload besides `ruleId`, `occurredAt`                      |
| ---------------------- | -------------------- | ----------------------------------------------------------- |
| `PricingRuleCreated`   | `PricingRule.create` | `kind`                                                      |
| `PricingRuleUpdated`   | `patch`              | `changedFields`, never empty: a no-op patch records nothing |
| `PricingRuleActivated` | `activate`           | —                                                           |
| `PricingRuleArchived`  | `archive`            | —                                                           |
| `PricingRuleDeleted`   | `delete`             | —                                                           |

They are published in process, after the commit, through the `DomainEventPublisher` port; the only adapter, `LoggingDomainEventPublisher`, writes one structured pino line per event. No broker and no outbox: nothing outside the API reacts to a rule change yet, and the `audit_log` trigger stays the audit trail ([ADR 0022](adr/0022-object-oriented-domain-model.md)).

## 6. Runtime view

### 6.1 A pricing manager creates a rule (US1)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
sequenceDiagram
    autonumber
    participant M as 👤 Pricing manager
    participant F as Next.js (BFF)
    participant A as API — PricingRuleController
    participant U as CreatePricingRule (domain)
    participant R as PgPricingRuleRepository
    participant D as PostgreSQL

    M->>F: Submits the form
    F->>F: zod validation (same rules as the API)
    F->>A: POST /pricing-rules + Bearer JWT (from httpOnly cookie)
    A->>A: AppThrottlerGuard → JwtGuard → RolesGuard(pricing_manager)
    A->>A: DiscriminatedBodyPipe('kind') → CreatePricingRuleDto, @Actor() = JWT subject
    A->>U: execute(toDefinitionInput(body), actor)
    U->>R: nextId()
    R->>D: nextval of the identity sequence
    U->>U: PricingRule.create(id, input, now): invariants, records PricingRuleCreated
    U->>R: add(rule, actor)
    R->>D: inAuditedTransaction: begin, set_config(oneprice.actor)
    R->>D: INSERT pricing_rule (overriding system value) + pricing_rule_time_window
    D-->>D: CHECK and foreign keys + audit_row_change() writes audit_log
    R->>D: SELECT the rule back, commit
    D-->>R: row
    R-->>U: PricingRule (reconstituted)
    U->>U: events.publish(rule.pullEvents()), after the commit
    U-->>A: PricingRule
    A-->>F: 201 Created + Location (toPricingRuleResponse)
    F-->>M: Redirect to the rule, toast announced (aria-live)
```

If anything fails, the transaction is rolled back, the error travels back as a typed domain error or a PostgreSQL error code, and the global `ProblemDetailsFilter` turns it into `application/problem+json` (§9).

### 6.2 A basket is priced (`POST /quotes`)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
sequenceDiagram
    autonumber
    participant U as Pricing manager or data analyst
    participant A as API — QuoteController
    participant Q as QuoteBasket (domain)
    participant P as PgCandidateRuleFinder
    participant D as PostgreSQL

    U->>A: POST /quotes {lines[productId, quantity], segmentCode?, at?}
    A->>A: QuoteRequestDto validation (1..100 lines, quantity 1..999, no repeated productId)
    A->>Q: execute(toQuoteRequest(body))
    Q->>Q: segmentCode ?? 'standard', at ?? clock()
    Q->>P: find({productIds, segmentCode, at})
    P->>D: ONE query (CANDIDATE_QUERY) on the published views: segment exists?,<br/>products, active rules on product OR category, segment, offerInForceAt (Paris windows)
    D-->>P: one row per product × candidate rule
    P-->>Q: CandidateSearch {segmentKnown, products[candidates]}
    alt unknown segment or products
        Q-->>A: UnknownSegmentError / UnknownProductsError
        A-->>U: 422 problem+json (unknown_segment / unknown_products, every id listed)
    else
        Q->>Q: BasketPricer: per line, RuleConflictResolver (§7, ADR 0013), Money totals
        Q-->>A: Quote (lines, applied rules, totals)
        A-->>U: 200 toQuoteResponse {lines[…, appliedRules], baseTotalCents, discountCents, totalCents, segmentCode, at}
    end
```

One SQL round-trip whatever the basket size (no N+1, checked by `pg-candidate-rule-finder.int.test.ts`, which counts queries). Nothing is written: the simulator neither stores the quote nor touches the audit trail. Today the route is open to the two back-office roles; a checkout system would get its own JWT role.

### 6.3 The data analyst reads a report (US2)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
sequenceDiagram
    autonumber
    participant An as 👤 Data analyst
    participant Pm as 👤 Pricing manager
    participant A as API — ReportController
    participant U as Report use cases
    participant R as Report adapters<br/>(reader, directory, refresher)
    participant D as PostgreSQL

    rect rgb(238, 244, 251)
    Note over An,D: Live report over any period (effectiveness, top/flop, uplift)
    An->>A: GET /reports/rules/effectiveness?from&to&sort&page (Bearer JWT)
    A->>A: JwtGuard + RolesGuard (pricing_manager, data_analyst)<br/>ValidationPipe: instants, sort/order/kind whitelists, page bounds
    A->>U: ReportRuleEffectiveness.execute(request)
    U->>U: resolvePeriod: default last 30 days (Clock),<br/>half-open, from < to, at most 366 days;<br/>default sort, order and page
    U->>R: effectiveness(period, filters, sort, page)
    R->>D: rule_effectiveness($from, $to, $segment)<br/>+ count(*) and the page in one statement
    D-->>R: total + rows (bigint/numeric as strings)
    R-->>U: RuleEffectiveness[] + total
    U-->>A: EffectivenessPage
    A-->>An: 200 JSON, Cache-Control private, no-cache + weak ETag (304 when unchanged)
    end

    rect rgb(255, 248, 225)
    Note over An,D: Daily trend, read from the materialized view
    An->>A: GET /reports/rules/:id/daily?from&to (Paris days)
    A->>U: ReportRuleDailyStats.execute
    U->>R: directory.ruleExists(id) → 404 pricing_rule_not_found if not
    U->>R: dailyStats(id, from, to)
    R->>D: generate_series(days) ⟕ rule_daily_stats_mv<br/>× materialized_view_refresh
    D-->>R: one row per day (zeros included) + refreshed_at
    A-->>An: 200 JSON {days, refreshedAt}, ETag W/"hash(refreshedAt, id, from, to)",<br/>Cache-Control private, no-cache, Vary Authorization
    end

    rect rgb(241, 245, 249)
    Note over Pm,D: Refresh (nightly job in production)
    Pm->>A: POST /reports/refresh (pricing_manager only, 2 per minute)
    A->>U: RefreshRuleDailyStats.execute
    U->>R: refresher.refresh()
    R->>D: select refresh_rule_daily_stats()
    D->>D: refresh materialized view concurrently<br/>(readers keep the previous content)<br/>upsert materialized_view_refresh
    D-->>R: refreshed_at
    A-->>Pm: 204 — every daily ETag changes with refreshed_at
    end
```

The effectiveness and top reports sum the materialized view (one row per Paris day, rule and segment) over the whole days of the period and compute only the partial days and the days since the last refresh live, by the same SQL function that defines the view; the daily trend reads the view alone, and the uplift is computed live. The view is refreshed `CONCURRENTLY` by the PL/pgSQL function `refresh_rule_daily_stats()`, so readers are never blocked; the measurements are in [`sql-optimisation.md`](sql-optimisation.md#rule-effectiveness-reports-us2-l6). The reports screen of the back-office reads these routes.

### 6.4 The closed days are exported to BigQuery (bonus)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
sequenceDiagram
    autonumber
    participant S as Scheduler or pricing manager
    participant A as POST /reports/exports<br/>or pnpm report:export
    participant U as ExportRuleDailyStats
    participant R as PgDailyStatsRefresher<br/>+ PgRuleReportReader
    participant X as ReportExporter
    participant B as BigQuery

    S->>A: {from?, to?} (Paris days, at most 31)
    A->>U: execute(request)
    U->>R: refresher.closedUntil()
    R-->>U: Paris day of refreshed_at − 15 min
    U->>U: to defaults to it, from to the day before;<br/>to after it → 409 export_period_not_closed
    U->>R: reader.dailyActivity(from, to)
    R-->>U: rows of rule_daily_stats_mv (day, rule, segment)
    U->>X: replaceDays({from, to, rows, exportedAt})
    X->>B: create the table if missing<br/>(partitioned by sales_day, clustered by pricing_rule_id)
    loop each day of [from, to)
        X->>B: load job into rule_daily_stats$YYYYMMDD, WRITE_TRUNCATE<br/>(or delete the partition of a day without rows)
    end
    A-->>S: 200 {from, to, days, rows, exportedAt}
```

The use case only exports **closed** days: those the last refresh of the materialized view covers in full. Each day replaces its own partition in one load job, so an export is idempotent and atomic per day, costs no query bytes, and can simply be run again after a failure. The adapter is chosen at startup: `BigQueryReportExporter` when `BIGQUERY_PROJECT_ID` and `BIGQUERY_DATASET` are set (credentials from Application Default Credentials), `DisabledReportExporter` otherwise, which answers `503 report_export_disabled`. The tests use a fake dataset for the adapter and `InMemoryReportExporter` for the e2e, never Google Cloud. Rationale and rejected options (`MERGE`, streaming inserts) in [ADR 0019](adr/0019-bigquery-export.md).

## 7. Pricing engine

How one basket line gets its price — the heart of the kata's "conflict resolution" bonus. Candidate selection comes from [ADR-0006](adr/0006-conflict-resolution-policy.md); rounding and stacking from [ADR-0013](adr/0013-quote-rounding-and-stacking.md), which supersedes 0006 on those points.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart TD
    start(["Basket line: product, quantity,<br/>segment, instant"]) --> sql["SQL: candidate rules (offerInForceAt)<br/>status = active<br/>AND target = product OR its category<br/>AND segment is null or matches<br/>AND instant ∈ [valid_from, valid_until)<br/>AND (no window OR window contains Paris time)"]
    sql --> compute["discountAmount of each candidate on the whole line<br/>percentage: basis points, half up<br/>fixed: amount × qty, capped<br/>buy X get Y: floor(qty / (X+Y)) × Y × unit price"]
    compute --> keep["Keep the contenders:<br/>discount > 0"]
    keep --> any{"Any contender?"}
    any -- no --> base["Total = base price × qty,<br/>no rule applied"]
    any -- yes --> rank["Rank contenders: 1. highest priority<br/>2. biggest discount<br/>3. lowest id"]
    rank --> alone["Outcome per non-stackable contender:<br/>that rule alone"]
    rank --> chain["One outcome for the stackable contenders:<br/>chained in rank order, each on the amount left<br/>(a rule taking 0 is not listed)"]
    alone --> choose["Choose the outcome:<br/>1. leader with the highest priority (the override)<br/>2. largest total discount<br/>3. lowest leader id"]
    chain --> choose
    choose --> result(["Line: base, discount, total ≥ 0,<br/>applied rules in order"])
    base --> result

    classDef io fill:#1168bd,stroke:#0b4884,color:#fff
    classDef sql fill:#e5e7eb,stroke:#4b5563,color:#0f172a
    classDef dom fill:#fff4d6,stroke:#b8860b,color:#0f172a
    classDef decision fill:#ffffff,stroke:#1d4ed8,color:#0f172a
    class start,result io
    class sql sql
    class compute,keep,rank,alone,chain,choose,base dom
    class any decision
```

_Grey runs in PostgreSQL, yellow runs in the domain (pure TypeScript, unit-tested)._

All amounts are integer cents. Each discount is capped at what is left, so a line is never negative without a final clamp. The policy is pinned by two tables of unit tests: `quote/domain/discount/quote-discount.test.ts` (rounding, caps) and `quote/domain/pricing/rule-conflict-resolver.test.ts` (one row per conflict scenario).

## 8. Deployment view

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart LR
    subgraph dev["Docker Compose — one host, ports on 127.0.0.1 only"]
        direction TB
        subgraph edge["network edge"]
            frontDev["web<br/>oneprice-web, Next standalone<br/>:3000"]
            k6["k6<br/>grafana/k6, profile load<br/><i>on demand</i>"]
        end
        subgraph data["network data (internal)"]
            pg[("postgres:17-alpine<br/>:5440<br/>volume postgres-data")]
            migrate["migrate<br/>one-shot"]
            seed["seed<br/>profile seed, one-shot"]
        end
        apiDev["api<br/>oneprice-api, node 24<br/>:4010 — on both networks"]
        frontDev --> apiDev --> pg
        k6 --> apiDev
        migrate --> pg
        seed --> pg
    end

    subgraph ci["CI — GitHub Actions / GitLab CI"]
        direction TB
        quality["format · lint · typecheck ·<br/>unit tests · build · audit"]
        containers["build both images ·<br/>compose up · k6 smoke"]
        e2e["DB + HTTP e2e tests<br/>service: postgres:17"]
        fe["Playwright · axe · visual ·<br/>Lighthouse (e2e package)"]
        quality --> e2e --> fe
        quality --> containers
    end

    classDef container fill:#438dd5,stroke:#2e6295,color:#fff
    classDef database fill:#438dd5,stroke:#2e6295,color:#fff
    classDef tool fill:#999,stroke:#6b6b6b,color:#fff
    classDef step fill:#dbeafe,stroke:#1d4ed8,color:#0f172a
    class apiDev,frontDev,migrate,seed container
    class pg database
    class k6 tool
    class quality,e2e,fe,containers step
```

- **Start order**: `postgres` healthy → `migrate` exits 0 → `seed` exits 0 (only with `--profile seed`) → `api` healthy (`/health/ready`) → `web`. `migrate`, `seed` and `api` share one image ([ADR 0018](adr/0018-container-images-and-load-test-profile.md)).
- **Isolation**: the `data` network is internal, so it has no route out. Only the API joins both networks, and the web container cannot reach the database. Postgres also stays on the default network, only to publish 127.0.0.1:5440 for host tools.
- **Hardening**: every published port is bound to `127.0.0.1`. The application containers run as a non-root user, with a read-only root file system, all capabilities dropped and CPU and memory limits. Each has a healthcheck and a restart policy. Secrets come from the untracked root `.env` and are never baked into an image. Details are in [`security.md`](security.md#containers).
- **Non-production overlays**: `devops/compose.non-prod.yml` holds what the demo and the load tests share (API with `NODE_ENV=test`, Turnstile off). `pnpm demo:compose` and `pnpm load:compose` are the only places the overlay files are listed; every other `demo:*` and `load:*` script calls them.
- **Load tests**: `devops/load/compose.load.yml` adds the `k6` service and switches the API to the `load-test` rate-limit profile, which is refused in production. See [`performance.md`](performance.md).
- **Database roles**: the API connects as the database owner. Separate roles (a read/write role for the API, a read-only role on the report views for analysts) are not done. The reason is in [`security.md`](security.md#left-open).

### 8.1 Production target, behind Cloudflare ([ADR 0015](adr/0015-sentry-turnstile-cloudflare.md))

```mermaid
flowchart LR
    browser["Browser"] --> front["Front<br/>Next.js on its own host"]
    browser -. "Turnstile widget" .-> ts["Cloudflare Turnstile"]
    front -- "HTTPS" --> cf["Cloudflare<br/>proxy · WAF · rate limit"]
    cf -- "X-Forwarded-For: visitor, BFF<br/>firewall: Cloudflare ranges + BFF egress IPs" --> api["Pricing API<br/>pnpm start, Sentry preloaded"]
    api --> pg[("PostgreSQL<br/>private network")]
    api -- "siteverify, 3 s, fail closed" --> ts
    api -. "unexpected 5xx, scrubbed" .-> sentry["Sentry"]
```

- **Cloudflare** terminates TLS and filters at the edge (WAF, rate limiting). The origin firewall accepts only [Cloudflare's IP ranges](https://www.cloudflare.com/ips/) and the BFF's egress IPs, with Authenticated Origin Pulls (mTLS) recommended; PostgreSQL is never exposed.
- **The API** runs with `TRUST_CF_CONNECTING_IP=true`, `TRUSTED_PROXY_RANGES` set to the BFF's egress addresses and `TRUST_PROXY=0`: only peers inside those ranges are trusted proxies. In this chain (browser → BFF → Cloudflare → API) Cloudflare's `CF-Connecting-IP` names the BFF, a trusted proxy, so the visitor comes from the `X-Forwarded-For` walk; `CF-Connecting-IP` gives the visitor only when the browser reaches Cloudflare directly. The other supported chains are listed in [ADR 0015](adr/0015-sentry-turnstile-cloudflare.md). The visitor IP keys the throttler and goes to Turnstile.
- **Turnstile** guards `POST /auth/token`, after the throttler and before the credentials.
- **Sentry** (on when `SENTRY_DSN` is set) receives only unexpected `5xx`, tagged with the problem's `correlationId`, without bodies, cookies, credentials or IPs.

## 9. Cross-cutting concepts

### Errors — RFC 9457 Problem Details

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart LR
    e1["Domain error<br/><i>RuleNotFound, InvalidTransition…</i>"] --> f
    e2["Validation error<br/><i>class-validator</i>"] --> f
    e3["PostgreSQL error<br/><i>23505, 23514, 23503…</i>"] --> f
    e4["Auth error<br/><i>401 / 403 / 429</i>"] --> f
    f["Global exception filter<br/><i>the kata's error middleware</i>"] --> out["application/problem+json<br/>{type, title, status, detail, instance, errors[]}"]

    classDef src fill:#f1f5f9,stroke:#64748b,color:#0f172a
    classDef filter fill:#438dd5,stroke:#2e6295,color:#fff
    classDef result fill:#d5f5e3,stroke:#1e8449,color:#0f172a
    class e1,e2,e3,e4 src
    class f filter
    class out result
```

| Source                                    | Status                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| Validation, unknown field, `__proto__`    | 400                                                    |
| Missing/invalid token                     | 401                                                    |
| Wrong role                                | 403                                                    |
| Not found                                 | 404                                                    |
| Unique violation `23505`, stale `version` | 409                                                    |
| Check/foreign key `23514`/`23503`         | 422                                                    |
| Body over 128 KiB                         | 413                                                    |
| Body that is not JSON                     | 415                                                    |
| Too many requests                         | 429                                                    |
| Anything else                             | 500, logged with a correlation id, no internals leaked |

### Security

- **Authentication**: `POST /auth/token` checks the password with scrypt + `timingSafeEqual` and the same message for "unknown user" and "wrong password" (no account enumeration). It returns a short-lived HS256 JWT; the app refuses to start if the secret is shorter than 32 characters.
- **Authorisation**: a global guard — every route is private unless marked public; `@Roles()` restricts writes to `pricing_manager` and reports to `data_analyst` / `pricing_manager`.
- **Rate limiting** ([ADR 0011](adr/0011-rate-limiting.md)): throttler guard before the JWT guard, 100 requests/min per IP and route, plus 20 logins/min per IP and 5 per IP + e-mail; in-memory per instance (Redis store to scale out); trusted proxy ranges (`TRUSTED_PROXY_RANGES`, Cloudflare's) decide which `X-Forwarded-For` to believe.
- **Swagger UI**: `SWAGGER_ENABLED`, on by default outside production and off in production; `back/openapi.json` stays the committed contract.
- **Hardening**: helmet headers, CORS allow-list, JSON body ≤ 128 KiB, a body that is not JSON refused with `415`, a `__proto__` member refused with `400`, `whitelist` + `forbidNonWhitelisted` validation, parameterised SQL only, structured logs (pino) without tokens or bodies.
- **Front (BFF)**: the JWT lives in an httpOnly, `SameSite=Lax`, `Secure` cookie set by a Server Action; the browser never reads it. `proxy.ts` verifies the token (HS256, shared secret, [ADR 0008](adr/0008-jwt-roles-and-bff.md)), redirects unauthenticated users, keeps only the X-Forwarded-For entry of the `TRUSTED_PROXY_HOPS` trusted proxies, sets a per-request nonce CSP (Turnstile allowed, Sentry ingest only when configured) and the locale; the API client (`openapi-fetch`, types generated from `openapi.json`) is `server-only`, forwards `X-Forwarded-For` and maps problem+json; a `401` clears the cookies and sends the user back to sign-in. Environment validated with zod, server and public variables apart; CI fails if a server-only value reaches `.next/static`.

### Validation: zod and class-validator

Two libraries, one per job. **class-validator** checks request DTOs in the API, because Nest's `ValidationPipe` and the OpenAPI generator read its decorators, so one class is both the check and the contract. **zod** checks configuration (the API's and the BFF's environment) and every form and route parameter in the front, where there is no class to decorate and the schema doubles as the TypeScript type. The domain re-checks its own invariants in either case.

### Money and time

- Money: `integer` cents in the database, `number` (safe integers) in TypeScript, formatted only at the UI edge with `Intl.NumberFormat`.
- Instants: `timestamptz`, ISO-8601 with offset in the API. Time windows are wall-clock times in **Europe/Paris**, evaluated in SQL with `AT TIME ZONE 'Europe/Paris'`, so a "17:00–19:00 happy hour" stays right across daylight-saving changes.

### Testing strategy

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'fontSize': '14px', 'primaryColor': '#eef4fb', 'primaryBorderColor': '#438dd5', 'primaryTextColor': '#1f2937', 'secondaryColor': '#f1f5f9', 'tertiaryColor': '#ffffff', 'lineColor': '#64748b', 'clusterBkg': '#f8fafc', 'clusterBorder': '#cbd5e1', 'titleColor': '#0f172a', 'edgeLabelBackground': '#ffffff', 'actorBkg': '#1168bd', 'actorBorder': '#0b4884', 'actorTextColor': '#ffffff', 'actorLineColor': '#94a3b8', 'signalColor': '#334155', 'signalTextColor': '#1f2937', 'labelBoxBkgColor': '#eef4fb', 'labelBoxBorderColor': '#438dd5', 'noteBkgColor': '#fff8e1', 'noteBorderColor': '#e0b84d', 'sequenceNumberColor': '#ffffff'}}}%%
flowchart TB
    subgraph pyramid[" "]
        direction TB
        l5["<b>Load</b> — k6: smoke, load, spike, stress, soak, breakpoint<br/><i>p95 budgets per endpoint</i>"]
        l4["<b>End-to-end UI</b> — Playwright on the production build, axe, visual regression, Lighthouse"]
        l3["<b>HTTP e2e</b> — Supertest on the real app wiring + real PostgreSQL<br/><i>auth, roles, validation, problem+json, security headers</i>"]
        l2["<b>Integration</b> — repositories, migrations, constraints, triggers on a dedicated test database"]
        l1["<b>Unit</b> — entities, value objects, use cases, conflict-resolution table<br/><i>no framework, no database, milliseconds</i>"]
        l5 --- l4 --- l3 --- l2 --- l1
    end
    style pyramid fill:none,stroke:none
    classDef top fill:#fde2e2,stroke:#c0392b,color:#0f172a
    classDef high fill:#fdebd0,stroke:#d68910,color:#0f172a
    classDef mid fill:#fff4d6,stroke:#b8860b,color:#0f172a
    classDef low fill:#dbeafe,stroke:#1d4ed8,color:#0f172a
    classDef base fill:#d5f5e3,stroke:#1e8449,color:#0f172a
    class l5 top
    class l4 high
    class l3 mid
    class l2 low
    class l1 base
```

- Tests describe behaviour (Arrange / Act / Assert), never implementation details.
- Builders, fixtures and harnesses live in a `testing/` folder of each slice — never next to production code. A slice shares its builders through `testing/public.ts`; the app-wide harness (`createTestApp`, the probe routes) lives in `back/testing/`, and technical helpers (test pool, scratch database, test config) in `shared/infrastructure/testing/`.
- File suffixes pick the runner: `*.test.ts` are unit tests (`pnpm test`, no database); `*.int.test.ts` are integration tests of an adapter against PostgreSQL without HTTP (repositories, migrations, constraints, triggers) and `*.e2e.test.ts` go through the HTTP app. Both of the latter run with `pnpm --filter @oneprice/back test:integration` (`vitest.config.e2e.mts`) on the dedicated test database (`oneprice_test`, or `TEST_DATABASE_NAME` so that two checkouts can run side by side), one file at a time.
- Each acceptance criterion of [`docs/acceptance-criteria.md`](acceptance-criteria.md) links to the test that proves it.
- **End-to-end UI** (`e2e/`, [ADR 0020](adr/0020-end-to-end-package.md)): specs reach the pages only through page objects (`e2e/testing/pages/`, given a locale) and the demo accounts through `DEMO_USERS`. Seeded periods follow the seed's calendar (`SEED_TODAY`); a date that must stay in the future, such as a draft's start, derives from the real clock that the API judges it against. Every rule a spec writes gets a name unique to its project, worker and retry, so the specs run in parallel. Lighthouse reuses the session that `auth.setup` saved instead of signing in on its own.

## 10. Quality requirements

Budgets come from UX research, not from what the code happens to do today; a slower endpoint is a bug that fails CI.

| Scenario                                | Budget                       | Checked by                                           |
| --------------------------------------- | ---------------------------- | ---------------------------------------------------- |
| Read endpoint (list, get, report)       | p95 ≤ 300 ms                 | k6 thresholds per route                              |
| Write endpoint (create, update, delete) | p95 ≤ 400 ms                 | k6 thresholds per route                              |
| Quote of a 20-line basket               | median < 100 ms, 1 SQL query | `quote.e2e.test.ts` (time budget) + query-count test |
| Quote of a 50-line basket under load    | p95 ≤ 300 ms                 | k6 thresholds (`quote_large`), `docs/performance.md` |
| Main content after navigation           | ≤ 1 s                        | Playwright                                           |
| Largest Contentful Paint                | ≤ 2.5 s                      | Lighthouse (CPU ×4)                                  |
| Interaction to Next Paint               | ≤ 200 ms                     | Playwright / Lighthouse                              |
| Cumulative Layout Shift                 | ≤ 0.1                        | Lighthouse                                           |
| Accessibility                           | WCAG 2.2 AA                  | axe in Playwright + manual checklist                 |

## 11. Risks and technical debt

| Risk / debt                                          | Mitigation or rationale                                                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Hand-written SQL can drift from the TypeScript types | Repository integration tests hit the real schema; row → entity mappers are typed and tested                            |
| HS256 shared secret instead of an identity provider  | Fine for a kata; production would use the group's OIDC provider (RS256 + JWKS) — the guard is the only place to change |
| Materialized view lags behind live sales             | Refresh cadence documented; live views remain available for same-day questions                                         |
| Seed is synthetic                                    | Deterministic and large enough ([figures](data-model.md#seed)) to make `EXPLAIN ANALYZE` meaningful                    |
| Single PostgreSQL instance                           | Out of scope; read replicas for reports would be the first scaling step                                                |

## 12. Glossary

| Term          | Meaning                                                                                                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pricing rule  | A discount rule: kind + value + target + segment + period (+ time windows) + priority. The code and the docs never call it a "promotion"                                                                                                                           |
| Buy X get Y   | Buy X items, get Y more free. A deliberate generalisation of the brief's buy-one-get-one: BOGO is buy 1 get 1, "3 for 2" is buy 2 get 1. Counted per line, even for a category rule ([ADR 0013](adr/0013-quote-rounding-and-stacking.md#clarification-2026-12-03)) |
| Segment       | Customer group: `standard`, `loyalty` (Carrefour card holders), `pass` (Carrefour Pass). A quote without a segment is priced for `standard`                                                                                                                        |
| Stackable     | A rule that chains with the other stackable rules, each on what the previous ones left; the chain competes as one outcome against each non-stackable rule alone ([ADR 0013](adr/0013-quote-rounding-and-stacking.md))                                              |
| Quote         | The computed price of a basket, line by line, with the rules that applied; the back-office screen that asks for one is the simulator                                                                                                                               |
| Base price    | Shelf price before any discount, in cents                                                                                                                                                                                                                          |
| Effectiveness | Revenue, discount granted, units sold and uplift attributed to a rule over a period                                                                                                                                                                                |

### Ubiquitous language across the layers

One word per concept, from the table to the screen:

| Concept       | Database                                                   | API                                                                   | Back-office (en)                       |
| ------------- | ---------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------- |
| Pricing rule  | `pricing_rule`                                             | `/pricing-rules`, `PercentageRuleResponseDto`…                        | Rules                                  |
| Rule kind     | `kind`: `percentage`, `fixed_amount`, `buy_x_get_y`        | `kind`, same values                                                   | Percentage, Fixed amount, Buy X, get Y |
| Status        | `status`: `draft`, `active`, `archived`                    | `status`, `POST …/activate`, `POST …/archive`                         | Draft, Active, Archived                |
| Stackable     | `stackable`                                                | `stackable`                                                           | Stackable                              |
| Time window   | `pricing_rule_time_window`                                 | `timeWindows[]`                                                       | Time windows (Paris time)              |
| Segment       | `customer_segment.code`                                    | `segmentCode`, `/customer-segments`                                   | Segments                               |
| Quote         | not stored                                                 | `POST /quotes`                                                        | Simulator                              |
| Applied rule  | `sale_line_applied_rule`, published as `report_rule_usage` | `appliedRules[]` of a quote line                                      | Applied rules (simulator)              |
| Effectiveness | `rule_effectiveness()`, `rule_daily_stats_mv`              | `/reports/rules/effectiveness`, `/top`, `/{id}/daily`, `/{id}/uplift` | Reports: Usage rate, Uplift            |

**Two paths for one rule.** `/pricing-rules/{id}` is the rule as `pricing-rule` owns it (write
model, manager only); `/reports/rules/…` is the rule as `report` sees it through
`pricing_rule_reported` (read model, analyst too). Two bounded contexts, two resources: the path
says which one answers. Both are part of the published contract and are not renamed.

**Error codes.** A problem's `code` is snake_case and names the refusal, prefixed by the resource
when it is about one (`pricing_rule_not_found`, `pricing_rule_frozen`, `pricing_rule_expired`,
`unknown_segment`, `captcha_failed`, `export_period_not_closed`…); a field refusal carries its own
code in `errors[].code`. A few grew without the prefix (`stale_version`,
`archived_rule_immutable`, `invalid_status_transition`); clients already match on them, so they
stay. The `code` is the contract, never the `detail` text.
